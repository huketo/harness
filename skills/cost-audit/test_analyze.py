"""Synthetic local-log contracts; no host sessions or catalogs are read."""
import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import analyze

FIXTURES = Path(__file__).parent / 'fixtures'
NOW = 1793059200  # 2026-10-27 UTC


class LocalSourcesTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(dir=Path(__file__).parent)
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.claude = self.root / 'claude'
        self.codex = self.root / 'codex'
        project = self.claude / 'projects' / 'synthetic'
        project.mkdir(parents=True)
        shutil.copyfile(FIXTURES / 'claude.jsonl', project / 'main.jsonl')
        sub = project / 'main' / 'subagents'
        sub.mkdir(parents=True)
        row = json.loads((FIXTURES / 'claude.jsonl').read_text().splitlines()[0])
        row['message']['id'] = 'msg-sub'
        row['requestId'] = 'req-sub'
        (sub / 'agent-one.jsonl').write_text(json.dumps(row)+'\n')
        sessions = self.codex / 'sessions' / '2026'
        sessions.mkdir(parents=True)
        shutil.copyfile(FIXTURES / 'codex.jsonl', sessions / 'rollout-one.jsonl')
        self.rates = self.root / 'rates.json'
        shutil.copyfile(FIXTURES / 'rates.json', self.rates)

    def args(self, source, *extra):
        return analyze.parse_args(['--source', source, '--days', '7',
            '--claude-dir', str(self.claude), '--codex-dir', str(self.codex),
            '--rates', str(self.rates), *extra])

    def run_report(self, source, *extra):
        with patch.object(analyze.time, 'time', return_value=NOW):
            return analyze.run(self.args(source, *extra))

    def test_claude_deduplicates_requests_and_tracks_subagents(self):
        report = self.run_report('claude')
        base = report['baseline']
        self.assertEqual(base['request_count'], 2)
        self.assertEqual(base['total_tokens'], 750)
        self.assertAlmostEqual(base['nominal_cost_usd'], .00123)
        self.assertEqual(base['agent_type_spend']['subagent']['requests'], 1)
        self.assertEqual(base['source_spend']['claude']['requests'], 2)
        detectors = {d['id']: d for d in report['detectors']}
        self.assertIn('claude', detectors['low_effort_expensive']['details']['unsupported_sources'])
        self.assertEqual(detectors['compaction_churn']['details']['compaction_count'], 1)
        self.assertEqual(detectors['fat_tool_result']['findings'][0]['count'], 1)

    def test_codex_last_usage_cache_model_effort_and_compaction(self):
        report = self.run_report('codex')
        base = report['baseline']
        self.assertEqual(base['request_count'], 2)
        self.assertEqual(base['total_tokens'], 1320)
        self.assertAlmostEqual(base['cost_composition']['input']['nominal_cost_usd'], .0011)
        self.assertAlmostEqual(base['cost_composition']['cache_read']['nominal_cost_usd'], .00013)
        self.assertEqual(base['model_spend']['gpt-other']['requests'], 1)
        self.assertEqual(base['agent_type_spend']['subagent']['requests'], 2)
        rows, tools, compactions, warnings = analyze.load_local_source('codex', [self.codex], analyze.load_rates(self.rates), 0, int(NOW*1000), None, None)
        self.assertEqual([(r['model'], r['effort']) for r in rows], [('gpt-6.1-sol', 'low'), ('gpt-other', 'high')])
        self.assertEqual([r['input_tokens'] for r in rows], [400, 150])
        self.assertEqual(rows[1]['previous_timestamp'], rows[0]['timestamp'])
        self.assertNotEqual(rows[0]['entry_id'], rows[1]['entry_id'])
        self.assertEqual(tools[0]['tool_name'], 'exec_command')
        self.assertEqual(len(compactions), 1)

    def test_rates_plain_and_wrapped_exact_model(self):
        expected = self.run_report('codex', '--baseline')['baseline']['nominal_cost_usd']
        document = json.loads(self.rates.read_text())
        document['openai/gpt-6.1-sol'] = {'input_cost_per_token': 999}
        self.rates.write_text(json.dumps({'fetchedAtMs': 1, 'document': document}))
        self.assertEqual(self.run_report('codex', '--baseline')['baseline']['nominal_cost_usd'], expected)
        self.assertAlmostEqual(expected, .00243)

    def test_all_warns_for_absent_sources_and_defaults_to_all(self):
        shutil.rmtree(self.codex)
        report = self.run_report('all', '--baseline')
        self.assertEqual(analyze.parse_args([]).source, 'all')
        self.assertEqual(report['baseline']['request_count'], 2)
        self.assertTrue(any('codex' in w for w in report['parse_warnings']))
        self.assertEqual(set(report['baseline']['source_spend']), {'claude'})

    def test_filters_and_empty_local_period(self):
        self.assertEqual(self.run_report('claude', '--session', 'agent-one', '--baseline')['baseline']['request_count'], 1)
        self.assertEqual(self.run_report('codex', '--folder', 'absent', '--baseline')['baseline']['request_count'], 0)

    def test_previous_request_outside_period_and_unsupported_codex_signals(self):
        rows, _, _, _ = analyze.load_local_source(
            'codex', [self.codex], analyze.load_rates(self.rates),
            1792922460000, int(NOW*1000), None, None)  # after first request
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['previous_timestamp'], 1792922400000)
        report = self.run_report('codex')
        detectors = {d['id']: d for d in report['detectors']}
        self.assertIn('codex', detectors['cache_rebuild']['details']['unsupported_sources'])
        self.assertIn('codex', detectors['error_and_retry_spend']['details']['unsupported_sources'])

    def test_claude_standalone_summary_forms(self):
        main = self.claude / 'projects/synthetic/main.jsonl'
        rows = [json.loads(line) for line in main.read_text().splitlines()]
        for summary in (rows[-1], {'type': 'summary', 'timestamp': '2026-10-25T10:01:01Z'}):
            with self.subTest(summary_type=summary['type']):
                main.write_text(''.join(json.dumps(row)+'\n' for row in [*rows[:3], summary]))
                report = self.run_report('claude')
                compaction = next(d for d in report['detectors'] if d['id'] == 'compaction_churn')
                self.assertEqual(compaction['details']['compaction_count'], 1)

    def test_default_claude_dirs_add_claude_config_dir_once(self):
        home = self.root / 'home'
        (home / '.claude').mkdir(parents=True)
        (home / '.claude-work').mkdir()
        self.assertEqual(analyze.default_claude_dirs({}, home), [home / '.claude'])
        work = {'CLAUDE_CONFIG_DIR': str(home / '.claude-work')}
        self.assertEqual(analyze.default_claude_dirs(work, home), [home / '.claude', home / '.claude-work'])
        same = {'CLAUDE_CONFIG_DIR': str(home / '.claude')}
        self.assertEqual(analyze.default_claude_dirs(same, home), [home / '.claude'])
        missing = {'CLAUDE_CONFIG_DIR': str(home / 'absent')}
        self.assertEqual(analyze.default_claude_dirs(missing, home), [home / '.claude'])

    def test_multiple_claude_roots_and_invalid_line_warning(self):
        other = self.root / 'claude-other'
        shutil.copytree(self.claude, other)
        with (other / 'projects/synthetic/main.jsonl').open('a') as handle:
            handle.write('{invalid synthetic line\n')
        report = self.run_report('claude', '--claude-dir', str(other), '--baseline')
        self.assertEqual(report['baseline']['request_count'], 2)
        self.assertTrue(any('invalid JSON' in w for w in report['parse_warnings']))


class DocumentReadsTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.repo = self.root / 'synthetic-private-project'
        for name in ('AGENTS.md', 'CLAUDE.md', 'docs/agents/topic note.md'):
            path = self.repo / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.touch()
        subprocess.run(['git', 'init', '-q', self.repo], check=True)
        self.claude_log = self.root / 'claude/projects/project/main.jsonl'
        self.codex_log = self.root / 'codex/sessions/rollout-one.jsonl'
        for source, log in (('claude', self.claude_log), ('codex', self.codex_log)):
            log.parent.mkdir(parents=True)
            data = (FIXTURES / f'doc-reads-{source}.jsonl').read_text()
            log.write_text(data.replace('@REPO@', str(self.repo)))

    def report(self, *extra):
        args = analyze.parse_args([
            '--claude-dir', str(self.root / 'claude'), '--codex-dir', str(self.root / 'codex'),
            '--doc-reads', '--doc-root', str(self.repo), *extra,
        ])
        with patch.object(analyze.time, 'time', return_value=NOW):
            return analyze.run(args)

    def test_claude_read_and_bash_count_each_input(self):
        report = self.report('--source', 'claude')
        self.assertEqual({row['path']: (row['sessions'], row['reads']) for row in report.get('documents', [])},
                         {'AGENTS.md': (1, 1), 'docs/agents/topic note.md': (1, 3)})

    def test_codex_shell_uses_turn_cwd_and_command_workdir(self):
        report = self.report('--source', 'codex')
        self.assertEqual({row['path']: (row['sessions'], row['reads'], row['subagent_reads'])
                          for row in report.get('documents', [])},
                         {'AGENTS.md': (1, 4, 4), 'docs/agents/topic note.md': (1, 1, 1)})

    def test_unread_and_privacy_in_both_formats(self):
        report = self.report('--folder', self.repo.name)
        with self.subTest('unread'):
            self.assertEqual(report.get('unread'), [{'root': 1, 'path': 'CLAUDE.md'}])
        for output in (json.dumps(report), analyze.render_markdown(report)):
            with self.subTest('privacy'):
                self.assertNotIn(str(self.root), output)
                self.assertNotIn(self.repo.name, output)
                self.assertNotIn('synthetic-private-session', output)
                self.assertNotIn('SYNTHETIC_PRIVATE_TEXT', output)
                self.assertIn('system prompt', output)

    def test_linked_worktree_reads_fold_into_requested_root(self):
        def git(*args):
            subprocess.run(['git', '-C', str(self.repo), *args], check=True, capture_output=True)

        git('add', 'AGENTS.md')
        git('-c', 'user.name=Synthetic', '-c', 'user.email=test@example.invalid',
            '-c', 'commit.gpgsign=false', 'commit', '-m', 'Add a synthetic document')
        worktree = self.root / 'other-checkout'
        git('worktree', 'add', '--detach', str(worktree))
        child_log = self.claude_log.parent / 'main/subagents/agent-one.jsonl'
        child_log.parent.mkdir(parents=True)
        child_log.write_text(json.dumps({
            'type': 'assistant', 'timestamp': '2026-10-25T11:00:00Z', 'cwd': str(worktree),
            'message': {'content': [{'type': 'tool_use', 'id': 'child-read', 'name': 'Bash',
                                    'input': {'command': 'cat AGENTS.md'}}]},
        }) + '\n')
        report = self.report('--source', 'claude')
        row = next(row for row in report['documents'] if row['path'] == 'AGENTS.md')
        self.assertEqual((row['sessions'], row['main_reads'], row['subagent_reads']), (2, 1, 1))

    def test_shell_search_listing_and_git_c_do_not_change_other_reads(self):
        row = {
            'type': 'assistant', 'timestamp': '2026-10-25T11:00:00Z', 'cwd': str(self.repo),
            'message': {'content': [{'type': 'tool_use', 'id': 'bash-extra', 'name': 'Bash',
                                    'input': {'command': 'rg --files AGENTS.md CLAUDE.md; '
                                              'git -C docs show HEAD:AGENTS.md; cat AGENTS.md'}}]},
        }
        self.claude_log.write_text(json.dumps(row) + '\n')
        report = self.report('--source', 'claude')
        self.assertEqual([(row['path'], row['reads']) for row in report['documents']],
                         [('AGENTS.md', 2)])

    def test_session_and_period_filters(self):
        report = self.report('--session', str(self.codex_log), '--days', '1')
        self.assertEqual(report.get('documents'), [])
        report = self.report('--session', str(self.codex_log))
        self.assertEqual(sum(row['reads'] for row in report['documents']), 5)


if __name__ == '__main__':
    unittest.main()
