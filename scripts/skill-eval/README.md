# skill-eval

스킬 하나를 기준선(스킬 없음)과 다른 스킬들에 견주어 같은 과제로 반복 비교하는 실행기와 채점기입니다. 스위트 형식, 산출물 배치, 채점 결과 형식은 [`lib/schema.ts`](lib/schema.ts)가 소유합니다. 첫 스위트는 `awesome-interface`와 `emilkowalski/skills`의 스킬 16개를 비교하는 [`skills/awesome-interface/evals/compare/`](../../skills/awesome-interface/evals/compare/)이며, 사례 설계와 심은 결함은 그 디렉터리의 `CASES.md`에 있습니다.

## 준비

- `claude`(평가받는 에이전트), `codex`(판정자), `uv`(Playwright 렌더)가 PATH에 있어야 합니다. Chromium은 `uv run --with playwright`가 쓰는 Playwright 캐시에 있어야 합니다.
- 평가받는 세션은 기본적으로 현재 사용자의 Claude Code 설정(전역 `CLAUDE.md`, 플러그인, 거부 규칙)을 그대로 씁니다. 이 환경은 모든 arm에 같게 적용됩니다. 이 설정을 끄고 실행하려면 [격리 실행](#격리-실행과-지침-ablation)을 씁니다. effort는 `--effort`로 명시해야 `meta.json`에 실제 값이 남습니다.
- 평가받는 세션은 `bypassPermissions`로 `/tmp/skill-eval/` 아래 작업공간에서 실행됩니다. 실행 비용은 Opus 기준으로 세션 하나에 약 $0.1~$1.1이며, 기본값으로 case·arm마다 세션을 두 번 실행합니다.

## 실행과 채점

```bash
# 실행 계획만 보기
node scripts/skill-eval/run.ts --suite skills/awesome-interface/evals/compare/suite.json --effort high --dry-run

# 새 iteration 실행 (var/skill-eval/<suite>/iteration-<n>/)
node scripts/skill-eval/run.ts --suite skills/awesome-interface/evals/compare/suite.json --effort high

# 채점: 기계 검사, 화면 캡처, Codex 블라인드 판정, benchmark.md, viewer.html
node scripts/skill-eval/grade.ts --iteration-dir var/skill-eval/awesome-interface-compare/iteration-<n>
```

- 일부만 돌리려면 `--case <id,...>`, `--arm <key,...>`를 씁니다. 중단된 iteration은 `--iteration <n>`으로 이어 가며, 이미 끝난 run은 건너뜁니다. 이어 가는 iteration은 처음 실행한 모델, effort, 격리 여부를 그대로 쓰며, 다른 값을 주면 실행을 거부합니다.
- 결과는 `benchmark.md`(실행 정보, 한계, arm별 요약, 포커스 arm 기준 비교, case별 표, 실행이 읽은 파일)와 `viewer.html`(case와 run별로 arm의 화면·응답·diff·판정·읽은 파일을 나란히 보기)에서 봅니다. `var/`는 버전 관리하지 않습니다.

## 반복 실행과 판정

- `--runs`의 기본값은 2입니다. 채점기는 run 번호마다 각 arm의 같은 번호 run을 한 packet으로 묶어 판정하므로, 판정 수치도 run 번호별로 따로 나옵니다. `benchmark.md`의 arm별 표와 case별 표는 값 뒤 대괄호에 반복 간 범위(run 번호별 값의 최소~최대)를 적고, run이 하나뿐이면 `편차 미측정`으로 적습니다.
- 비교 표의 결론은 rubric 평균의 차이로 정합니다. 두 arm 각각의 run별 rubric 평균에서 최댓값과 최솟값의 차를 구하고, 둘 중 큰 값을 반복 간 범위로 씁니다. 차이의 절댓값이 그 범위 이하이면 `결론 보류`, 판정한 run이 하나뿐이면 `편차 미측정`, 그 밖에는 포커스 arm의 우세나 열세로 표시합니다. 포커스 arm은 로컬 스킬이나 `instructions`가 있는 arm입니다.
- 여러 case를 묶은 비교 요약은 차이와 반복 간 범위를 반복 case, 곧 비교한 모든 run 번호에서 판정된 case만으로 계산합니다. 어떤 run 번호에만 판정된 case를 넣으면, run 번호마다 평균에 들어가는 case가 달라져서 case 구성의 차이가 반복 간 편차처럼 보이기 때문입니다. 반복 case가 없으면 `편차 미측정`으로 표시합니다. 요약의 `rubric 차이 평균`과 승·패·무는 판정한 모든 비교로 셉니다.
- 판정자는 packet마다 두 번 판정합니다. 두 번째 판정은 첫 판정과 같은 packet을 보되, 섞은 라벨 순서를 거꾸로 붙이므로 모든 arm 쌍의 위치가 바뀝니다. 두 판정의 우열이 엇갈린 arm 쌍은 무승부로 세고, `judge.json`의 `runs[].passes`에 두 판정을, `rankingsAgree`에 순위 일치 여부를 남깁니다. `grade.ts --judge-passes 1`을 주면 packet마다 한 번만 판정합니다.
- 기존 `judge.json` 가운데 `version`이 없는 파일은 run 1을 한 번 판정한 결과로 읽습니다. 판정을 켠 채점은 기존 판정이 지금 판정할 수 있는 run 번호를 모두 덮고 판정 횟수가 `--judge-passes` 이상일 때만 그 판정을 다시 쓰고, 아니면 그 case를 다시 판정합니다.
- 실행기는 transcript의 도구 호출에서 실행이 읽은 경로를 모아 `meta.json`의 `reads`에 남깁니다. 대상은 `Read`의 `file_path`, `Glob`·`Grep`의 `path`, `Bash`의 읽기 명령(cat, sed, head, tail, less, grep, rg 등)이 받은 파일과 `<` 입력입니다. 읽기 명령의 파일에는 `rg --files`에 준 경로와 `grep -f`의 패턴 파일, `sed -f`·`awk -f`의 스크립트 파일도 들어갑니다. 스킬이 있는 arm은 `.skills/<name>/` 아래에서 arm이 나열한 스킬의 `SKILL.md`가 아닌 파일을 `skillFiles`로 따로 셉니다. 그 `SKILL.md` 본문은 실행이 읽지 않아도 system prompt에 이미 들어 있기 때문입니다.
- 실행기는 `/tmp/skill-eval/` 바로 아래의 작업공간, system prompt 파일, 스킬 준비 디렉터리에 스위트·iteration·case·arm·run을 SHA-256으로 해시한 값의 앞 12자를 이름으로 붙입니다. 실행은 이 디렉터리를 나열할 수 있는데, 예전처럼 경로에 스위트 이름과 arm이 드러나면 스킬이 없는 arm이 그 이름으로 사람의 홈 디렉터리를 검색해서 설치된 스킬을 읽었기 때문입니다. 스킬 이름은 스킬을 제공하는 자리인 작업공간 안의 `.skills/<name>/`과 스킬 준비 디렉터리 안에만 남습니다. 출력 위치인 `var/skill-eval/<suite>/iteration-<n>/<case>/<arm>/run-<k>/`의 배치는 그대로입니다. 이름에는 실행기를 부를 때마다 새로 뽑는 값도 들어가므로, 같은 스위트를 다른 case로 동시에 돌려도 서로의 디렉터리를 지우지 않습니다. 작업공간과 system prompt 파일은 그 run이 끝나면, 스킬 준비 디렉터리는 모든 run이 끝나거나 스킬을 준비하다 실패하면 지웁니다. `Ctrl+C`나 `SIGTERM`으로 멈춰도 에이전트를 끝낸 뒤 남은 임시 경로를 지웁니다. 작업공간은 지우기 전에 출력 위치의 `workspace/`로 복사합니다.
- 다음 읽기와 명령은 오염 신호로 표시합니다: `/tmp/skill-eval/` 아래에서 자기 작업공간 밖의 경로(다른 case·arm·run의 작업공간), `git log`·`git show`·`git diff` 같은 이력 조회, `var/skill-eval`이나 실행기의 출력 위치, `evals/` 아래의 경로나 `METHOD.md`(작업공간 안의 것도 포함하며, 작업공간 안에서는 작업공간 아래의 경로만 봅니다), 작업공간과 실행 자신의 파일 밖에서 `skills`라는 디렉터리를 지나거나 이름이 `SKILL.md`인 경로(예: `~/.claude/skills/<name>/SKILL.md`, 다른 저장소의 `skills/<name>/`), 그리고 `Bash`에서 `claude`·`codex`·`gemini`·`agy`·`opencode`·`cursor-agent`를 실행한 명령입니다. 다른 에이전트 CLI를 실행하면 그 세션의 비용과 읽기는 실행기의 기록에 남지 않습니다. 이 판정은 셸을 흉내 내는 토크나이저로 합니다. 한 명령 문자열 안의 `cd <dir>`은 그 뒤의 상대 경로에 반영하지만, 서브셸과 `pushd`, 변수, 스크립트 안의 파일 열기는 놓칠 수 있습니다. 따라서 신호는 확정이 아니라 `transcript.jsonl`에서 확인할 단서입니다.

## 스킬 자신의 사례 실행하기

스킬마다 `skills/<name>/evals/evals.json`에 사례를 둡니다. 형식과 검증은 [`lib/evals.ts`](lib/evals.ts)가 소유하고, `scripts/check-repo.ts`가 추적되는 모든 파일을 같은 함수로 검사합니다. `files`의 경로는 `evals/`를 기준으로 합니다. 실행기는 arm이 나열한 스킬과 함께, 그 스킬의 frontmatter `metadata.requires`가 적은 스킬을 같은 출처와 커밋에서 꺼내 `.skills/` 아래에 형제로 놓습니다(전이적으로). 그래서 스킬 사이의 상대 링크가 실행 중에도 열립니다. 함께 놓인 스킬은 `meta.json`의 `skills[].requiredBy`에 기록되며, 그 `SKILL.md`는 system prompt에 넣지 않습니다. 실행기는 스킬을 복사할 때 최상위 `evals/`와 `METHOD.md`를 뺍니다. `METHOD.md`에는 사례와 채점 기대, 이전 결과가 적혀 있어서, 복사하면 실행이 자신의 채점 기준을 읽을 수 있기 때문입니다. `root`를 주면 그 디렉터리가 작업공간의 루트가 되고, 주지 않으면 경로가 적힌 그대로 놓입니다. 실행기는 파일만 복사하므로, git 저장소나 원격처럼 파일이 아닌 준비가 필요한 사례(`repo-init`의 세 사례)는 그 준비를 사람이 한 실행에서만 뜻이 있습니다.

[`from-evals.ts`](from-evals.ts)는 이 파일을 실행기와 채점기가 읽는 스위트로 바꿉니다. 모델을 부르지 않으며, 결과는 `var/skill-eval/suites/<name>/`에 씁니다. 갈래는 `none`(스킬 없음)과 `skill`(HEAD의 스킬)이고, `--previous <gitref>`를 주면 `previous`(그 커밋의 스킬)가 더해집니다. `expected_output`이 판정자의 채점 기준이 됩니다.

```bash
node scripts/skill-eval/from-evals.ts --skill skills/tdd --previous HEAD~1
node scripts/skill-eval/run.ts --suite var/skill-eval/suites/tdd/suite.json --effort high
node scripts/skill-eval/grade.ts --iteration-dir var/skill-eval/tdd-cases/iteration-<n>
```

스킬을 만들거나 고치는 절차는 [`make-skill`](../../skills/make-skill/SKILL.md)이 소유합니다.

## 스킬을 고친 뒤 다시 비교하기

1. 스킬 변경을 커밋합니다. 로컬 스킬은 작업 트리가 아니라 커밋에서 읽습니다.
2. 새 iteration을 실행합니다. 판정은 한 iteration 안의 arm들만 비교하므로, 바뀐 arm과 비교할 arm을 함께 실행합니다. 예: `--arm none,ai --ref ai=<새 커밋>`. 고치기 전과 후의 스킬을 같은 판정 안에서 비교하려면 스위트에 `ref`를 고정한 arm(예: `"ai-prev": {"skills": [{"source": "local", "path": "skills/awesome-interface", "ref": "<이전 커밋>"}]}`)을 추가하고 `version`을 올립니다.
3. 이전 iteration과 같은 `--effort`, 같은 모델, 같은 격리 여부로 실행하고, 두 iteration의 `benchmark.md`를 나란히 봅니다. `결론 보류`나 `편차 미측정`으로 표시된 차이는 `--runs`를 늘려 다시 확인합니다.

스위트를 바꾸면 `version`을 올리고 새 iteration에서 실행합니다. 이어 가는 iteration은 처음 실행한 `suite.json`과 다르면 실행을 거부합니다.

## 격리 실행과 지침 ablation

`run.ts --isolated`는 평가받는 세션을 실행한 사람의 Claude Code 설정 없이 실행합니다. 인자는 [`lib/isolation.ts`](lib/isolation.ts)가 소유하며, 아래 라우팅 검사도 같은 함수로 인자를 만듭니다. 인자는 Claude Code 2.1.329의 `claude --help`와 실행 파일로 확인했고, 2.1.336의 `--help`도 같은 동작을 적습니다.

- `--safe-mode`는 로그인을 유지한 채 `CLAUDE.md`, 자동 메모리, hook, 플러그인 같은 사용자 맞춤 설정을 끕니다. 따라서 전역 `CLAUDE.md`의 import가 작업 트리 텍스트를 맥락에 넣지 못하고, Stop hook이 턴을 더 요청하지 못합니다.
- `--setting-sources ""`는 사용자, 프로젝트, 로컬 설정 파일을 읽지 않게 합니다.
- safe mode에서도 내장 플러그인은 남습니다. 그중 `AGENTS.md`를 맥락에 넣는 `cc-plugin-agents-md`는 `--settings`의 `enabledPlugins`로 끕니다. 스킬만 제공하는 내장 플러그인은 `--disable-slash-commands`로 스킬이 꺼지므로 그대로 둡니다.
- 설정 파일을 읽지 않으면 설치기가 사용자 설정에 넣은 자격 증명 읽기 거부 규칙도 빠집니다. 그래서 격리 실행은 [`.rulesync/permissions.jsonc`](../../.rulesync/permissions.jsonc)의 거부 규칙을 `Read(...)` 규칙으로 바꿔 같은 `--settings`에 넣습니다. 이 규칙은 `Read` 도구에 거는 규칙이므로, `Bash` 명령으로 같은 파일을 읽는 경로까지 막는다고 가정하지 않습니다.
- arm의 스킬과 `instructions`는 격리 실행에서도 `--append-system-prompt-file`로 전달합니다.
- 한계: 관리자가 배포한 정책 설정(managed settings)과 관리 플러그인의 hook은 `--safe-mode`에서도 적용되며, 이를 끄는 플래그는 없습니다. 그래서 격리한 실제 실행은 `managed-settings.json`이나 숨김 파일이 아닌 `managed-settings.d/*.json`에 hook이나 `policyHelper`가 있으면 모델을 부르기 전에 거부합니다. 목록을 읽거나 파일을 읽거나 해석할 수 없을 때(없는 경우는 제외)도 거부합니다. `--bare`는 이것까지 줄이지만 OAuth 로그인을 읽지 않으므로 쓰지 않습니다. Team·Enterprise 로그인은 서버가 관리하는 정책(server-managed settings)으로 hook을 받을 수 있는데, 이 실행기는 그 정책을 보거나 끌 수 없습니다.

격리 여부는 `iteration.json`과 run마다 `meta.json`의 `isolated`에 남고, `--dry-run`은 보낼 명령 줄과 관리 정책 검사 결과를 출력합니다.

항상 로드되는 지침(전역 `CLAUDE.md`, 플러그인의 공통 규칙, 저장소의 `AGENTS.md`)의 효과는 다음 절차로 잽니다.

1. 스위트의 arm마다 `instructions`에 지침 파일을 적습니다. 경로는 이 저장소의 루트를 기준으로 하고 pathspec이 아니라 글자 그대로 읽으며, 그 경로에 있는 일반 파일이어야 합니다. 파일은 arm의 로컬 ref(`--ref <arm>=<gitref>`, 기록된 ref, 로컬 스킬의 ref, `HEAD` 순)의 커밋에서 읽습니다. 그 텍스트는 스킬보다 먼저 system prompt 끝에 붙고, `meta.json`의 `instructions`에 경로, 커밋, SHA-256이 남습니다.
   - 조건 A(전체 지침): 공통 규칙, 저장소 지침, 도메인 지침을 모두 넣습니다.
   - 조건 B(도메인 지침만): 과제 주제를 다루는 지침 파일만 넣습니다.
   - 조건 C(최소 지침): `instructions`를 두지 않습니다.

   ```json
   "arms": {
     "full": { "skills": [], "instructions": ["plugin/rules/common.md", "AGENTS.md", "docs/agents/testing.md"] },
     "domain": { "skills": [], "instructions": ["docs/agents/testing.md"] },
     "minimal": { "skills": [] }
   }
   ```

2. `--isolated`로 실행합니다. 격리하지 않으면 실행한 사람의 지침이 세 조건 모두에 더해져서 차이를 가립니다.
3. 채점한 뒤 `full` 기준과 `domain` 기준 비교 요약을 읽습니다. `결론 보류`나 `편차 미측정`이 아닌 차이만 지침의 효과로 봅니다. 판정자에게 가는 packet에서는 지침 파일 경로를 경로마다 다른 별칭(`[redacted-path-<n>]`, 스위트의 지침 경로를 정렬한 순서)으로 가립니다. 같은 경로는 모든 라벨과 판정에서 같은 별칭이므로, 실행이 지침 파일을 고친 경우에도 packet의 파일 사본과 `changes.json`, `diff.patch`가 같은 파일을 가리킵니다. 파일 이름만 따로 언급한 응답은 가리지 않습니다.

## 설명 기반 라우팅 검사

[`route.ts`](route.ts)는 "스킬 설명만 보고 어느 스킬을 고르는가"를 검사합니다. 사례 파일의 후보 스킬마다 `skills/<name>/SKILL.md`의 frontmatter `description`을 읽고, 프롬프트마다 분류 호출을 한 번 보내 스킬 이름이나 `none` 하나를 받습니다. 스킬을 로드하거나 에이전트가 실제로 스킬을 발동하는지는 관찰하지 않으며, 보고서 첫머리에도 이 범위를 적습니다.

- 사례 파일은 [`routing/`](routing/)에 둡니다. 첫 파일 [`routing/design.json`](routing/design.json)은 디자인 스킬 여덟 개(`awesome-interface`, `design-md`, `make-font`, `make-logo`, `imagegen`, `image-to-code`, `diagram-design`, `awesome-slides`) 사이의 충돌 사례를 한국어와 영어 프롬프트로 담습니다. 스킬마다 `should_fire`(그 스킬로 가야 할 프롬프트)와 `should_not_fire`(`goes_to`에 적은 다른 스킬이나 `none`으로 가야 할 프롬프트)를 둡니다. 같은 프롬프트를 여러 곳에 적으면 기대값이 모두 같아야 하며, 분류 호출은 한 번만 합니다.
- 설명은 작업 트리가 아니라 커밋(`--ref`, 기본값 `HEAD`)에서 읽고, `scripts/check-repo.ts`의 `checkFrontmatter`가 거부하는 frontmatter는 같은 메시지로 거부합니다.
- 분류 호출은 실행마다 새로 만든 빈 임시 디렉터리에서 도구, 스킬, 슬래시 명령, MCP 서버 없이 `claude -p`로 보내며, 시스템 프롬프트는 라우터 지시 한 문장으로 바꿉니다. 사용자 설정은 [격리 실행](#격리-실행과-지침-ablation)과 같은 인자로 끄고, 관리 정책에 hook이 있으면 같은 검사로 거부합니다. 도구가 없으므로 자격 증명 거부 규칙은 넣지 않습니다.
  - `--max-turns 1`은 호출을 한 턴으로 제한합니다. 이 플래그는 2.1.329의 `--help`에 나오지 않지만 실행 파일이 받아들이므로, Claude Code를 올린 뒤에는 `--dry-run`으로 보낼 인자를 다시 확인합니다.
  - 서버가 관리하는 정책은 이 검사도 보거나 끌 수 없습니다. 그래서 결과는 서버 관리 정책이 없는 개인 로그인에서 실행했다는 가정 아래에서만 설명 기반 점수이며, 보고서 머리의 범위 문장이 이 가정을 적습니다.
- 답은 다섯 가지로 채점합니다: `correct`(기대한 답), `wrong`(다른 후보 스킬), `none`(스킬을 기대했는데 `none`), `malformed`(후보 이름이나 `none`이 아닌 답), `failed`(호출이 답 없이 끝남). 모두 `correct`일 때만 종료 코드가 0입니다.

```bash
# 보낼 요청만 출력하고 모델을 부르지 않습니다
mise run skill-route -- --dry-run

# 실제 실행: 프롬프트마다 유료 모델 호출이 한 번 일어납니다 (var/skill-eval/route/<suite>/run-<시각>/)
mise run skill-route
mise run skill-route -- --model claude-opus-5-5 --ref HEAD~1
```

같은 출력 위치와 같은 시각(초 단위)으로 실행 디렉터리가 이미 있으면 그 실행은 시작하지 않고 실패합니다. 결과 디렉터리에는 `report.md`(기대 답별 정답 수, 한국어와 그 밖의 프롬프트별 정답 수, 기대와 다르게 간 프롬프트 표), `results.json`, 호출별 `transcripts/`가 남습니다. 이 task는 `mise run check`와 CI에 들어 있지 않습니다. 설명을 고친 전후를 비교하려면 같은 모델로 `--ref`만 바꿔 두 번 실행하고 두 `report.md`를 나란히 봅니다.

## 테스트

```bash
node --test 'scripts/skill-eval/**/*.test.ts'
```

`run.test.ts`는 임시 저장소와 가짜 에이전트, 합성 transcript로 실행기(반복 실행, 격리 인자와 관리 정책 거부, `instructions`, 읽은 파일과 오염 신호)를 검사합니다. `grade.test.ts`는 합성 iteration과 가짜 판정자로 채점기(두 번의 판정과 라벨 뒤집기, 불일치의 무승부 처리, 반복 간 범위와 결론, 읽은 파일 표)를 검사합니다. `route.test.ts`는 임시 저장소와 가짜 에이전트로 라우팅 실행기와 채점을 검사합니다. 세 테스트 모두 모델을 부르지 않으므로, 실제 CLI가 격리 인자를 받아들이는지는 증명하지 않습니다.
