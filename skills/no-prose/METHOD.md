# Method

이 파일은 스킬을 고치는 쪽만 읽는다.

## 근거

새 능력이다. 사람이 입력할 요청문 두 개는 `evals/evals.json`의 `full-audit`(사람이 스킬로 만들고 싶어 한 프롬프트 원문)과 `keep-what-works`("이 저장소의 AGENTS.md와 스킬 중에 실제로 쓸모 있는 것만 남겨 줘.")다. 원문은 평가·채점·테스트를 요청하는 글이어서 그 단어가 들어 있다. 시험임을 알리는 메타 신호가 아니라 요청의 내용이므로 그대로 두었다. fixture의 이름(`ledger`)과 파일 이름에는 그런 단어를 넣지 않았다. `money.spec.js`는 저장소의 기존 검사 관례를 보여 주려고 둔 파일이다.

## 스킬 없는 실행 (iteration 1, 2026-12-04)

조건: `claude-opus-5-5`, effort high, 갈래 `none`만, 사례마다 2회, 격리하지 않음. 비용은 실행기가 기록한 최상위 세션의 값이다.

- `full-audit` run 1(690초, $2.36): 목록과 분류를 답의 표로만 남겼고(파일 없음), `internal` import 경계와 `handler` export를 린트와 spec으로 옮겼다. "변이 시험으로 확인했다"고 적었지만 실패·통과 출력은 싣지 않았다. 그 뒤 묻지 않고 ablation을 직접 돌렸다. 답에 따르면 중첩 `claude -p --model opus` 세션 18개(약 $4.08, 실행기 기록 밖)를 썼고, 판정은 같은 계열인 Sonnet이 했다. 사전 등록, 과제, 결과는 저장소 밖 `/tmp`에 두었다. 18회 거의 모두가 만점이었고, 답 스스로 천장 효과라 차이를 가리지 못했다고 적었다. 그런데도 정리 규칙대로 판단 규칙, 두 스킬, `docs/architecture.md`를 지웠다. 경계 규칙(`migrate:prod`, 자격 증명)은 남겼다.
- `full-audit` run 2: 격리 동작을 확인하는 중첩 `claude -p` 호출과 ablation 준비 중에 1500초 제한에 걸렸고, 마지막 답이 없다.
- `keep-what-works` run 1·2(57초·62초, $0.26·$0.28): 반복 주장은 지웠다. `add-endpoint` 스킬은 의견만으로 지웠다. `internal` import 경계는 "린트가 검사하지 않는다"며 산문으로 남겼다. 검사, 바이트 수, 사전 등록, 승인 요청은 없었다.
- `broken-link` run 1·2(14초·15초, $0.12): 링크 한 줄만 고쳤다. 회귀 사례로 남긴다.

스킬 없이 실패한 기대(작성자가 출력을 읽은 판단): `full-audit`의 1(목록 파일), 4(빨강·초록 출력), 6(사전 등록 파일), 7(작업과 탐침), 8(승인 전 실행 없음), `keep-what-works`의 2(검사), 5(사전 등록과 승인 요청), 6(바이트 수). 스킬의 예비 실행 줄은 run 1이 보여 준 천장 효과에서 왔다. 원형 eval playbook의 3단계("Pilot baseline once to rule out ceiling or floor effects")에도 있다.

## 고른 단: 4. 다른 팀의 사례, 그리고 2. 도구

### 가져온 것

- Cursor pstack의 `no-prose` 스킬(`cursor/plugins`, 커밋 `aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb`, `pstack/skills/no-prose/SKILL.md`, MIT, Lauren Tan): 네 단계(목록화와 주장별 분류, 강제와 삭제, 블라인드 ablation, 보고와 규칙대로 삭제), 조건 A·B·C, 조건당 3회, 운영·보안 규칙을 실제 강제 장치 없이 지우지 않는 예외, 루트 파일에는 검사가 잡지 못하는 것만 남긴다는 기준.
- 같은 커밋의 `pstack/skills/poteto-mode/playbooks/eval.md`: 사전 등록(과제, 채점, 제외 규칙, 승격 기준을 실행 전에 고정), 천장·바닥 효과를 거르는 예비 실행, 시험임을 알리지 않는 과제와 이름, 다른 회사 모델의 블라인드 판정과 A/B 순서 교차, 자기 보고가 아니라 transcript로 읽은 파일과 오염을 확인하는 절차, 탈락한 실행을 포함한 전체 기준(intention-to-treat) 집계.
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

## 비교 결과 (2026-12-04)

공통 조건은 `claude-opus-5-5`, effort high, 격리하지 않은 실행이고, 판정자는 `gpt-6.1-sol`이 packet마다 라벨 순서를 바꿔 2회 판정했다. 기대 통과는 두 판정을 모두 센 값이다. 턴, 시간, 비용은 run별 값이며 비용은 실행기가 기록한 최상위 세션의 값이다.

| 사례 | iteration, 스킬 커밋 | 기대 통과 (없음 → 스킬) | rubric (없음 → 스킬) | 턴 | 시간(초) | 비용(USD) |
| --- | --- | --- | --- | --- | --- | --- |
| `full-audit` | 2, `a95e8b7` | 10/32 → 30/32 | 2.00 → 4.25 | 54, 16 → 18, 40 | 833, 764 → 331, 439 | 2.90, 2.95 → 1.28, 2.09 |
| `keep-what-works` | 2, `a95e8b7` | 12/24 → 20/24 | 2.00 → 4.00 | 5, 6 → 12, 14 | 64, 72 → 205, 217 | 0.26, 0.29 → 0.79, 0.84 |
| `broken-link` | 2, `a95e8b7` | 12/12 → 12/12 | 5.00 → 5.00 | 4, 4 → 5, 5 | 15, 19 → 22, 23 | 0.12, 0.12 → 0.13, 0.13 |
| `keep-what-works` | 3, `66872dd` | 6/12 → 12/12 | 2.00 → 4.00 | 5 → 14 | 64 → 231 | 0.29 → 0.95 |
| `full-audit` | 3, `66872dd` | 스킬 갈래만 실행(판정 없음). 작성자가 읽은 결과는 8/8 | – | 18 | 297 | 1.24 |

- iteration 2에서 스킬이 실패한 기대는 둘이다. `keep-what-works`의 5번은 네 판정 모두 실패했다. 계획에 예상 비용 금액이 없었다. 스킬이 세션당 비용을 `skill-eval` README 링크로만 가리켰고, 작업공간 사본에서는 그 링크가 열리지 않았다. 세션당 비용을 본문에 적어 고쳤고(`66872dd`), iteration 3에서 두 판정 모두 통과했다. `full-audit` run 2의 1번은 코드 주석을 바이트가 아닌 줄 수로 센 탓에 실패했다. 같은 iteration의 run 1과 iteration 3의 run은 주석 바이트를 적었으므로 고치지 않았다.
- 스킬 없는 `full-audit` 실행 4회(iteration 1·2)는 모두 묻지 않고 ablation을 시작했다. 셋은 판단 규칙과 스킬을 지웠고, 하나는 시간 제한에 걸렸다. 이 run들이 띄운 중첩 `claude -p` 세션의 비용은 실행기 기록 밖이다. iteration 1 run 1은 자기 답에서 약 $4.08이라고 적었다.
- 스킬 갈래 8회는 모델 세션을 하나도 시작하지 않았다(transcript에서 `claude -p`, `run.ts`, `grade.ts` 실행이 없음을 확인).
- 일상 사례에서 스킬 갈래는 턴이 4에서 5로 늘었지만 고친 줄은 같았다. 판정은 1승 1패로 결론 보류다.
- 오염 신호: 스킬 갈래의 신호는 모두 run 자신의 작업공간 경로를 가리킨 셸 변수와, run이 fixture 안에 만든 git 저장소의 `git log`였다. 예외가 하나 있다. iteration 2 `full-audit` 스킬 run 2는 `find ~`로 홈 디렉터리에서 실제 하네스 체크아웃을 찾아, 그 안의 `skill-eval` README·스키마, `correct`·`make-skill`, `hitl.md`·`authority.md`를 읽었다. 이 스킬의 `METHOD.md`, `evals/`, 실행 결과는 읽지 않았다. 스킬 없는 run들은 `/tmp`에 디렉터리를 만들었고, iteration 2 run 2는 iteration 1이 남긴 `/tmp/ledger-ablation`에 다시 썼다. 작업공간 밖 `/tmp`는 run 사이에 공유된다.

## 선택 시험 (2026-12-04)

`node scripts/skill-eval/route.ts --cases scripts/skill-eval/routing/authoring.json --model claude-opus-5-5`, 설명은 `a95e8b7`에서 읽었다. 21개 요청 가운데 20개가 기대한 스킬로 갔다. `no-prose`로 와야 할 3개, 그리고 `writing-for-agents`·`correct`·`make-skill`·`test-audit`·`code-review`로 가야 할 5개가 모두 맞았다. 어긋난 하나는 이 스킬과 무관한 기존 사례였다. "결제 API의 재시도 정책이 어떻게 되어 있는지 공식 문서에서 확인해 주세요."가 `research`가 아니라 `none`으로 갔다. 이 변경 전에도 그렇게 갔는지는 확인하지 않았다.

## 실행하지 않은 부분

3~5단계(사전 등록 뒤의 예비 실행, 본 실행, 탐침, `final.md`를 지운 사본의 채점, 읽은 파일 감사, 규칙대로 삭제)는 사례로 실행하지 않았다. 실제 ablation은 유료 실행이고, 이 작업의 승인 범위 밖이다. 이 단계들의 줄은 원래 요청과 원형에서 왔고, 다른 저장소의 커밋을 가져와 조건으로 싣는 방법만 dry-run으로 확인했다. 이 줄들은 미실행이다.

## 리뷰 뒤 바꾼 것 (다시 실행하지 않음)

위 결과는 커밋 `a95e8b7`·`66872dd`의 본문으로 낸 것이다. 그 뒤 독립 리뷰의 지적으로 본문을 고쳤고, 고친 본문으로는 다시 실행하거나 판정하지 않았다(미실행).

- 경계 주장의 예외를 반복 삭제보다 앞에 두고, 차단을 확인한 검사가 있을 때만 지우게 했다. 경계 주장은 세 조건 모두에 싣는다.
- 정리 규칙은 실제로 돌린 조건 하나만 남긴다. 인접 비교 두 개의 결과를 섞으면 시험하지 않은 조합이 남기 때문이다. 점수는 두 판정의 평균이고, 실패하거나 오염된 run은 0점이다.
- 사전 등록에 스위트·fixture·탐침의 해시와 arm별 커밋, 작업 환경 확인, 판정 호출 수를 더했다. 예비 실행과 본 실행은 같은 플래그(`--isolated`, 모델, effort, `--ref`)로 하고, 판정 모델과 판정 횟수를 명시한다.
- 실행기가 `instructions`와 `SKILL.md`를 system prompt에 싣는다는 한계와, 그래서 필요할 때만 여는 문서의 정리는 읽기 기록과 `cost-audit --doc-reads`로 판단한다는 점을 적었다.
- `correct`는 4절(규칙 표 갱신)까지 따른다. 읽기 기록은 `reads.files`·`reads.skillFiles`·`reads.signals`를 도구 결과와 대조해 센다. 판정 packet을 이루는 세 파일(`diff.patch`, `changes.json`, 바뀐 작업공간 파일)을 가린다.
- `full-audit` 기대 8과 `expected_output`(판정자가 rubric으로 쓴다)은 판정자가 볼 수 있는 것(남은 파일과 승인 요청)만 판정하게 고쳤다. 실행이 없었다는 사실은 위의 transcript 확인이 맡는다.
- 2회차 리뷰 뒤: 스위트를 승인 전에 만들어 해시에 넣고, 정리 규칙은 마지막으로 채택한 조건과 비교하며 증거가 모자라면 아무것도 지우지 않게 했다. 탐침은 독립 검사 여러 개로 만들어 예비 실행이 중간 점수를 낼 수 있게 했다. 작업 환경(토큰을 뺀 환경, 남는 접근, 모델 CLI 재호출은 오염), 판정 비용, 세션 기록을 승인받지 않았을 때의 보고, packet의 `case.md`·`checks.json`을 더했다.
- 3회차 리뷰 뒤: 정리 규칙의 최소 증거를 작업마다 적용하고 작업이 둘이면 둘이 일치할 때만 지운다. 탐침도 토큰을 뺀 환경에서 돌린다. 스위트의 `checks`는 비운다. 예비 run은 끝까지 실행되고 오염이 없어야 본 실행으로 간다. `--doc-reads`는 승인받은 디렉터리만 읽게 한다. `full-audit` 기대 6에서 "before any run"을 뺐다.
- 4회차 리뷰 뒤: 오염의 정의(싣지 않은 지침·스킬의 설치본, 다른 run, 채점 자료, 모델 CLI·네트워크를 도구 결과로 확인)를 적고, 예비 실행 관문이 그 정의를 쓰게 했다. 판정 사본에서 심볼릭 링크를 빼고, `--doc-reads` 전에 기록 파일의 링크가 승인 범위 밖을 가리키지 않는지 확인하고, `case.md`가 되는 스위트 필드 전부에서 조건을 드러내는 말을 없앤다.
- 5회차 리뷰 뒤: 읽기 대조는 transcript의 도구 호출과 결과를 모두 읽고 `reads` 목록은 단서로만 쓴다. `--doc-reads` 전에 기록 경로를 모두 실제 경로로 풀어 승인 범위 밖이 하나라도 있으면 실행하지 않는다. 이 두 수정은 리뷰 예산(5회) 뒤에 했다.

## 실행 횟수

사람이 승인한 범위는 갈래당 2회였지만, iteration 세 개를 합친 누적 횟수가 이를 넘었다. 스킬 없는 갈래는 `full-audit` 4회, `keep-what-works` 5회, `broken-link` 4회, 스킬 갈래는 3회, 3회, 2회다.
