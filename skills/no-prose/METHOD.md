# Method

이 파일은 스킬을 고치는 쪽만 읽는다.

## 근거

새 능력이다. 사람이 입력할 요청문 두 개는 `evals/evals.json`의 `full-audit`(사람이 스킬로 만들고 싶어 한 프롬프트 원문)과 `keep-what-works`("이 저장소의 AGENTS.md와 스킬 중에 실제로 쓸모 있는 것만 남겨 줘.")다. 원문은 평가·채점·테스트를 요청하는 글이어서 그 단어가 들어 있다. 시험임을 알리는 메타 신호가 아니라 요청의 내용이므로 그대로 두었다. fixture의 이름(`ledger`)과 파일 이름에는 그런 단어를 넣지 않았다. `money.spec.js`는 저장소의 기존 검사 관례를 보여 주려고 둔 파일이다.

## 고른 단: 4. 다른 팀의 사례, 그리고 2. 도구

### 가져온 것

- Cursor pstack의 `no-prose` 스킬(`cursor/plugins`, 커밋 `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb`, `pstack/skills/no-prose/SKILL.md`, MIT, Lauren Tan): 네 단계(목록화와 주장별 분류, 강제와 삭제, 블라인드 ablation, 보고와 규칙대로 삭제), 조건 A·B·C, 조건당 3회, 운영·보안 규칙을 실제 강제 장치 없이 지우지 않는 예외, 루트 파일에는 검사가 잡지 못하는 것만 남긴다는 기준.
- 같은 커밋의 `pstack/skills/poteto-mode/playbooks/eval.md`: 사전 등록(과제, 채점, 제외 규칙, 승격 기준을 실행 전에 고정), 시험임을 알리지 않는 과제와 이름, 다른 회사 모델의 블라인드 판정과 A/B 순서 교차, 자기 보고가 아니라 transcript로 읽은 파일과 오염을 확인하는 절차, 탈락한 실행을 포함한 전체 기준(intention-to-treat) 집계.
- 같은 커밋의 `pstack/skills/principle-encode-lessons-in-structure/SKILL.md`: 구조로 고쳤으면 구조만 남긴다는 따름정리. 이 저장소에서는 `correct`가 같은 원칙을 이미 소유한다.

### 이 저장소의 도구로 바꾼 것

| 원래 | 바꾼 것 | 이유 |
| --- | --- | --- |
| `principle-encode-lessons-in-structure` 스킬을 적용 | `correct` 2·3절로 검사를 만들고 빨강·초록 출력을 남긴다 | 이 저장소에서 규칙을 검사로 옮기는 절차와 규칙 표는 `correct`가 소유한다 |
| poteto-mode의 arena(후보 모델 여러 개를 병렬로 띄움)와 Cursor `agent-transcripts/` | `scripts/skill-eval`의 `run.ts --isolated`, arm의 `instructions`, `--runs 3`, `meta.json`의 `reads`와 오염 신호, `grade.ts`의 두 번 판정과 라벨 뒤집기 | 같은 일을 하는 실행기와 채점기가 이미 있다. 실행기나 채점기를 새로 만들지 않는다(`make-skill` 3절) |
| 다른 회사의 판정 모델 | `grade.ts`의 기본 판정자(Codex) | 평가받는 모델(Claude)과 다른 계열이다 |
| 판정 전에 에이전트의 메모를 지운다 | iteration 사본에서 run마다 `final.md`를 지우고 그 사본을 채점한다 | 판정 packet은 `final.md`를 싣는다(`scripts/skill-eval/lib/grade/judge.ts`). 파일이 없으면 packet에 "no final reply was recorded"가 들어간다 |
| 한 번도 열리지 않은 문서 | 실험 run의 `reads`·`skillFiles`로 세고, 실제 세션은 `cost-audit --doc-reads`로 센다 | 세션 기록은 민감한 호스트 자료라서 승인 범위에 넣는다(`docs/agents/authority.md`) |
| 사람이 실험을 직접 설계하고 실행 | 계획 전체를 파일로 사전 등록하고, `hitl.md`대로 한 번에 승인받은 뒤에만 실행한다. 승인이 없으면 1·2단계와 계획만 보고한다 | 조건 3개 × 3회 × 작업 1~2개와 판정은 `authority.md`의 질문 없는 범위를 넘는 유료 실행이다. 에이전트는 기억이 없으므로 규칙을 파일에 고정하고 그 SHA-256을 승인 요청에 싣는다 |
| 사용자만 부르는 스킬(`disable-model-invocation: true`, `/no-prose`) | 모델이 부르는 스킬 | 사람의 짧은 요청("쓸모 있는 것만 남겨 줘")이 이름 없이도 이 스킬에 닿아야 한다. 설명이 이웃 스킬과 겹치는지는 선택 시험으로 본다 |
| Cursor 경로(`.cursor/rules`, `.cursor/skills`) | 이 저장소의 지침 위치(`AGENTS.md`, `docs/agents/`, `skills/`, `.agents/skills/`, `plugin/rules/`)와 다른 도구의 규칙 디렉터리 | 하네스의 파일 배치에 맞춘다 |
| 대표 작업은 저장소에서 고른다 | 객관적 기준과 탐침이 있는 작업이 없으면 테스트를 함께 더한 과거 커밋에서 만든다 | 원형은 작업이 있다고 가정한다. 이 저장소에서 처음 실행할 때는 없다 |

### 다른 저장소의 텍스트

`run.ts`는 지침과 로컬 스킬을 하네스 체크아웃의 커밋에서 읽는다(`scripts/skill-eval/lib/run/runner.ts`의 `repoRoot`). 다른 저장소의 커밋을 하네스 체크아웃의 ref로 가져오면 그 커밋의 파일을 조건으로 실을 수 있다. 2026-12-04에 임시 클론에서 확인했다: 합성 저장소의 커밋을 `refs/no-prose/target`으로 가져온 뒤 `run.ts --dry-run --isolated --runs 3 --ref full=<sha> --ref domain=<sha>`가 그 커밋의 `AGENTS.md`, `docs/domain.md`, `.agents/skills/notes`를 arm에 실었고, `readInstruction`과 `materializeLocal`이 같은 커밋에서 파일을 읽었다. 실제 모델 실행은 하지 않았다.

## 더 높은 단이 통하지 않은 이유

- 검사: 어떤 주장이 코드를 반복하는지, 어떤 지침이 판단인지, 남은 텍스트가 행동을 바꾸는지는 기계로 판정할 수 없다. 이 스킬이 만드는 결과물은 검사이지만, 그 검사를 고르는 절차는 판단이다.
- 도구: 실행, 판정, 읽은 파일 기록은 `skill-eval`과 `cost-audit`가 이미 한다. 스킬은 그 도구를 어떤 순서와 조건으로 쓰는지만 담는다.
- 알려진 방법론: ablation과 사전 등록은 이름난 실험 방법이지만, 지침 텍스트에 적용하는 절차는 pstack의 사례가 가장 가깝다.
