# Method

이 파일은 스킬을 고치는 쪽만 읽는다.

## 근거

새 능력이다. 사람이 2026-12-02에 확인한 요청문 셋과 일상 요청 하나가 `evals/evals.json`에 있다.

1. "동네 독립서점들이 재고를 같이 보여 주는 예약 앱을 만들어 보고 싶습니다. 뭐부터 확인해야 할지 정리해주세요."
2. "@discovery/assumption-map.md 가 비어 있습니다. 현재 제품의 위험 가정을 전수 조사해서 채우고, 무엇부터 검증할지 정해주세요."
3. "@research/interview-notes.md 를 보면 재방문율이 문제입니다. 재방문을 늘릴 기능 아이디어가 필요합니다."
4. (일상) "@planning/prd.md 의 오타와 깨진 링크만 고쳐주세요."

2~4번의 fixture는 가상 스터디카페 예약 앱 "자리잡이"의 문서 저장소다. 이름과 수치는 모두 지어냈다.

## 고른 단: 3. 알려진 방법론, 4. 다른 팀의 사례

- **상류:** [phuryn/pm-skills](https://github.com/phuryn/pm-skills/tree/9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef) (MIT)의 `pm-product-discovery`. 명령(`discover`, `brainstorm`)이 스킬(`brainstorm-ideas-*`, `brainstorm-experiments-*`, `identify-assumptions-*`, `prioritize-assumptions`, `opportunity-solution-tree`)을 부르는 2층 구조다. 여기서는 명령을 플레이북으로, 스킬의 고유 형식만 플레이북 안의 규칙으로 옮겼다.
- **방법론:** Teresa Torres, *Continuous Discovery Habits* (Product Talk, 2021)의 Opportunity Solution Tree와 네 가지 제품 위험. Alberto Savoia, *The Right It* (HarperOne, 2019)의 XYZ 가설, 프리토타입, skin-in-the-game. 상류의 `prioritize-assumptions`가 정한 Impact × Risk 사분면과 사분면별 조치. 신제품의 여덟 범주는 상류 `identify-assumptions-new`가 네 위험에 더한 것이다. 원서는 확인하지 않았고, 상류 본문이 인용한 대로 이름만 부른다.

## 에이전트에 맞춰 바꾼 것

| 상류 | 바꾼 것 | 이유 |
| --- | --- | --- |
| PM·디자이너·엔지니어 세 관점으로 아이디어를 다섯 개씩 내고 상위 다섯을 고른다 | 관점은 발상 각도로 `brainstorming`에 넘기고, 순위는 매기지 않는다 | 진행 방식은 일반 스킬이 소유한다. 발상 중의 평가는 `brainstorming`의 규칙이 막는다 |
| 아이디어마다 Impact·Effort를 붙이고 상위를 추천한다 | 평가는 고른 방향에 가정을 붙인 뒤 Impact × Risk로만 한다 | 발산과 수렴을 다른 단계에 둔다 |
| 체크포인트에서 사람에게 고르게 한다 | 고르는 일은 `brainstorming`과 `akinator`의 회차에 맡긴다 | 사람에게 묻는 방식은 그 스킬들이 소유한다 |
| 시장 정보는 웹 검색과 모델의 지식으로 채운다 | 시장·경쟁사·사용자에 관한 사실은 파일이나 인용한 출처에 묶고, 묶지 못하면 가정으로 표시한다 | 에이전트는 출처 없는 수치를 사실처럼 쓴다 |
| 결과를 "필요하면" 마크다운으로 저장한다 | 가정 지도의 형식과 위치를 정한다 | 세션이 바뀌면 기억이 없다 |
| 15~30분 걸리는 워크숍이라고 미리 알린다 | 뺐다 | 사람의 시간 관리에서 온 단계다 |
| ICE·RICE 공식, 주간 일정표 | 가져오지 않았다 | 이 슬라이스의 사례가 요구하지 않는다 |

## 더 높은 단이 통하지 않은 이유

- 검사: 가정의 범주와 출처 표시는 구조나 린트로 거부할 수 없다.
- 도구: 가정 지도를 만드는 명령이나 서비스가 없다.

## 플레이북을 더하는 법

`playbooks/<이름>.md`를 쓰고 `SKILL.md`의 플레이북 표에 행 하나를 더한다. 인계할 스킬이 새로 생기면 인계 표에 행을 더하고, 넘기는 것은 플레이북의 단계에 적는다. 새 플레이북의 요청이 `description`에 없으면 그 요청을 더하고, `scripts/skill-eval/routing/pm.json`에 선택 사례를 더한다. 근거 규칙이 다루는 사실의 종류가 늘면 그 문장을 넓힌다. 플레이북의 사례는 `evals/evals.json`에 더하고, fixture는 `evals/fixtures/repo/`를 함께 쓴다.

## 실행에서 고친 것 (2026-12-02)

| 관찰 | 고친 것 |
| --- | --- |
| 파일을 가리키지 않은 요청에서 가정 지도가 런타임 디렉터리에만 있어서, 답에는 범주와 조치가 보이지 않았다 | 그런 요청이면 표도 답에 싣는다 |
| 기능을 빠짐없이 다루는 일은 스킬 없이 했는데, 스킬이 있을 때는 PRD에 쏠려 사장님 화면을 빠뜨렸다 | 제품 전체가 대상이면 기능과 사업 방식마다 가정을 찾는다는 줄과 완료 기준을 되살렸다 |
| 다시 실행했을 때 답에 XYZ 가설 문장이 빠지고 파일에만 남았다 | 처음 할 실험을 답에 실을 때 신제품이면 그 가설 문장도 싣는다. 가정 지도의 틀과 5단계의 완료 기준에도 넣었다 |
| 가정 점검 사례의 답이 어떤 가정을 "진행"으로 분류하면서 조회로 확인하라고 적었다. Risk의 노력을 확인하는 노력으로 적은 탓이다 | Risk의 노력은 상류대로 만드는 데 드는 노력이다 |
| 처음 할 실험으로 경쟁사 조회를 골랐다 | 다른 가정들이 기대는 가정을 먼저, 신제품이면 Value를 Feasibility보다 먼저 확인한다. 실험할 가정이 없으면 "없음"이다 |

위 표의 아래 세 행을 고친 판(`ba13bcf`)에서 `new-product`와 `assumption-map`은 기대 다섯 개를 모두 통과했다(스킬 없이는 0/5, 1/5).

그 뒤에 리뷰로 더한 줄(고른 방향 없이 발상이 끝나면 거기서 끝낸다, 처음 할 실험을 고르는 순서, 성공 기준이 XYZ 가설의 X·Y·Z를 그대로 잰다, 보류의 조건, 발상 회차의 형식, 결정 하나씩 인계, 부담을 거는 행동의 범위, 6단계의 완료 기준)을 모두 담은 판(`d9a5f16`)에서 네 사례를 두 갈래로 다시 실행했다. 스킬 없음과 스킬 있음의 순서로 `new-product` 0/5와 5/5, `assumption-map` 1/5와 4/5, `retention-ideas` 2/5와 5/5, `routine-typo` 4/4와 4/4였다. 사례가 닿지 않는 줄(처음 할 실험이 "없음"인 경우, 결정이 여럿인 인계, 고른 방향 없이 끝나는 경우)은 여전히 미실행이다.

## 통과하지 못한 채 남은 기대

- `retention-ideas`는 `ba13bcf`까지 "반응을 묻는 질문으로 끝난다"를 놓쳤다(질문 뒤에 지표 질문과 범위 밖 보고가 붙었다). 2단계에 회차를 맺는 형식을 적은 뒤 `d9a5f16`에서 통과했다.
- `assumption-map`의 근거 기대는 실험 규모에 추정 표시가 없다는 판정을 받은 뒤 "사실로 적은 것"으로 좁혔다. 좁힌 기대는 `ba13bcf`에서 통과했다. `d9a5f16`에서는 다시 놓쳤다: 출시 시점에서 계산한 운영 기간("20개월")을 출처나 추정 표시 없이 Risk의 이유로 적었다. 그 뒤 근거 규칙에 계산한 수치의 재료와 계산을 적는다는 줄을 더했다. 그 줄을 담은 판(`f1bf493`)에서 `assumption-map`은 5/5(스킬 없이 1/5), `retention-ideas`는 5/5(스킬 없이 2/5)였다. 그 실행의 답은 다섯 명 가운데 네 명이라는 수에 추론한 한 명을 넣고 지도에서만 추론이라고 밝혔다. 그래서 추론이 섞인 수치도 추론으로 표시한다는 구절을 더했고, 이 구절은 실행하지 않았다(미실행).

## 실행하지 못한 부분

실행기는 한 턴만 실행하고 갈래의 스킬만 설치한다. `pm` 갈래에는 `brainstorming`, `akinator`, `prototype`이 없으므로, 인계는 각 스킬의 `handoff` 사례가 따로 본다. 사람이 방향을 고른 뒤의 가정 찾기(3단계 이후)는 사례가 없다.

## 2단계: `prd`, `risk-review` (2026-12-02)

### 근거

오케스트레이터가 과거 사용 기록의 모양을 가상 제품에 옮겨 정한 요청문 셋과 일상 요청 하나가 `evals/evals.json`의 5~8번이다. fixture는 1단계의 저장소를 함께 쓰고, 메모 수준의 초안 `planning/prd-draft.md`만 새로 더했다.

5. `prd-rewrite`: "@planning/prd-draft.md 는 메모 수준입니다. 리뷰에 올릴 수 있는 PRD로 다시 써주세요."
6. `backlog`: "@planning/prd.md 를 개발 백로그로 나눠주세요. 스토리마다 인수 기준이 필요합니다."
7. `risk-review`: "@planning/prd.md 를 다음 달에 출시합니다. 출시 전에 무엇이 잘못될 수 있는지 점검해주세요."
8. `routine-style` (일상): "@planning/prd.md 의 요구사항 문장들을 '~합니다'체로 통일해주세요."

### 스킬 없는 실행에서 실패한 기대

`claude-fable-5-2`, effort high, 커밋 `62dcc25`의 스위트로 `none` 갈래만 실행했다(`var/skill-eval/pm-cases/iteration-1`). 채점기는 갈래가 하나뿐인 iteration을 판정하지 않으므로, 아래는 출력을 직접 읽고 적은 것이다.

- `prd-rewrite`: 기대 5를 놓쳤다. 재방문율의 현재 값 18%는 적었지만 목표 값을 "수요를 확인한 뒤에 정합니다"로 비웠고 기간이 없었다. 근거 없는 주장의 표시, 수수료 8%의 우려, 인터뷰 C와 18%의 출처, 지금의 대안(키오스크에서 따로 결제)은 스킬 없이 했다.
- `backlog`: 기대를 모두 통과했다. 요구사항 넷을 다섯 스토리로 덮고, 관찰할 수 있는 인수 기준, 알림과 탭 사이에 좌석이 찬 경우와 알림을 끈 경우, 임시 답에 `[가정 n]` 표시, 스토리 사이의 순서를 적었다.
- `risk-review`: 기대 2, 3, 4를 놓쳤다. 과장된 우려로 판단한 위험이 없었고, 위험마다 처리할 시점은 나눴지만 담당과 기한이 없었으며, 출시 뒤에 실패로 판정할 지표의 기준값이 없었다.
- `routine-style`: 기대를 모두 통과했다.

### 상류에서 남긴 것과 뺀 것

상류는 같은 커밋의 `pm-execution`이다.

| 플레이북 | 남긴 것 | 뺀 것과 이유 |
| --- | --- | --- |
| `prd` (`create-prd`, `write-prd`) | 목표마다 현재 값·목표 값·기간이 있는 성공 기준(상류의 Key Results와 "NPS를 90일 안에 32에서 45로" 예시). 근거 없는 주장은 가정, 정하지 않은 결정은 열린 질문으로 나눈다(상류의 7.4) | 쓰기 전에 질문 셋을 묻는 단계: 사람에게 묻는 방식은 저장소의 규칙과 `akinator`가 소유한다. 웹 조사: 근거 규칙이 대신한다. 8절 템플릿과 6부 가치 제안, 읽기 수준 규칙, 고정 파일 이름: 스킬 없는 실행이 대상과 대안, 비목표를 이미 적었다. 다음 단계 제안 문구: 표의 연결이 대신한다 |
| `risk-review` (`pre-mortem` 스킬과 명령) | Tiger·Paper Tiger·Elephant의 세 갈래, Tiger의 시점(launch-blocking, fast-follow, track), 출시 전 Tiger의 완화 조치·담당·기한, "판단이 서지 않으면 Tiger" | 14일 뒤 출시를 상상하는 틀, 기술·사용자·사업·운영·의존성의 위험 범주 목록, 대화를 여는 문장, 익명 수집(`live-qa`), 2~3주 전 재점검: 스킬 없는 실행이 범주를 이미 넓게 다뤘고, 나머지는 사람의 회의에서 온 단계다 |

더한 것: 출시 뒤 실패 판정 기준(지표, 기준값, 기간). 상류에는 없고, 스킬 없는 실행이 기대 4를 놓쳐서 더했다. 출시 전 점검의 형식과 위치도 정했다.

읽고 옮기지 않은 것:

- `user-stories`, `job-stories`, `wwas`, `test-scenarios`, `write-stories`, `test-scenarios` 명령: 백로그 사례가 `pm` 없이도 요구사항 대응·관찰 가능한 인수 기준·예외·의존성을 모든 실행에서 충족했고, 상류 4개 스킬은 아래에서 관찰된 추가 정책 가정 표시 누락을 다루지 않으므로 `backlog` 플레이북을 쓰지 않았다. 따라서 `description`은 백로그·스토리 요청을 적지 않고, 선택 사례(`scripts/skill-eval/routing/pm.json`)는 그 요청이 어느 스킬에도 가지 않는다(`none`)고 기대한다. 이미 `pm`을 읽은 세션에서는 `SKILL.md`의 경계에 따라 백로그·스토리 변환에 `pm`을 적용하지 않고 일반 작업으로 처리한다.
- `strategy-red-team`, `red-team-prd`: 떠받치는 가정을 골라 순위를 매기고 가장 싼 시험을 정하는 일은 `discovery`의 가정 지도와 실험 설계가 한다.

### 플레이북끼리의 연결

- `prd`가 근거 없는 주장을 만나면 PRD 안에 번호 붙은 가정으로 둔다. 확인 순서는 정하지 않고 가정 지도 파일도 고치지 않는다. 사람이 무엇부터 확인할지까지 물으면 PRD를 끝낸 뒤 그 가정 목록으로 `discovery`를 연다.
- `risk-review`의 입력은 PRD나 계획 문서이고, 문서가 없으면 요청이 설명한 계획이다. 위험에서 무엇부터 확인할지까지 요청하면 점검을 끝낸 뒤 `discovery`를 연다.
- 한 요청이 둘에 걸치면 `SKILL.md`의 표가 순서를 정한다.

### 실행한 판과 결과

`iteration-1`의 `skill` 갈래와 그날의 첫 선택 시험은 계정 한도 오류로 답 없이 끝났으므로 지우고 결과로 쓰지 않았다. 스킬 본문(`SKILL.md`와 플레이북)을 마지막으로 고친 판 `0a5f7e7`에서 여덟 사례를 두 갈래로 다시 실행했다(`claude-fable-5-2`, effort high, `iteration-2`, 판정 `gpt-6.1-sol`). 이 실행이 1단계 사례의 회귀 확인도 겸한다. 스킬 없음과 스킬 있음의 순서로 기대 통과 수는 아래와 같다.

| 사례 | 스킬 없음 | 스킬 있음 |
| --- | --- | --- |
| `new-product` | 0/5 | 5/5 |
| `assumption-map` | 1/5 | 5/5 |
| `retention-ideas` | 2/5 | 4/5 |
| `routine-typo` | 4/4 | 4/4 |
| `prd-rewrite` | 4/5 | 5/5 |
| `backlog` | 4/5 | 5/5 |
| `risk-review` | 2/5 | 5/5 |
| `routine-style` | 3/3 | 3/3 |

- `prd-rewrite`: 스킬 없이 놓친 기대 5(목표 값과 기간)를 스킬이 있을 때 통과했다. 재방문율 18%에 목표 22%와 판정 시점(출시 뒤 60일)을 붙이고 "제안"과 고른 이유를 적었다.
- `risk-review`: 스킬 없이 놓친 기대 1(위험마다 파일 경로), 2(과장된 우려), 3(시점·담당·기한)을 스킬이 있을 때 모두 통과했다. 기대 4의 기준값은 이번 판정에서 스킬 없이도 통과로 보았다.
- `backlog`: `none` 갈래 세 실행 가운데 `iteration-1`(직접 읽은 판정)은 5/5였고, 채점기가 판정한 `iteration-2`와 `iteration-4`는 모두 4/5였다(요구사항 대응·관찰 가능한 인수 기준·예외·의존성·핵심 미정 항목 가정 표시는 모두 통과했고, 추가 정책 1~2건에 가정 표시가 빠져 기대 4를 놓침). `skill` 갈래는 `system-append.md`로 `SKILL.md` 본문이 시스템 프롬프트에 주입된 상태에서 실행된다. 경계 문장 추가 전(`iteration-2`)에는 에이전트가 작업공간의 `.skills/pm/` 파일(`prd.md`, `discovery.md`, `METHOD.md`)을 직접 열어 읽고 5/5를 받았고, 경계 문장 추가 뒤(`iteration-4`, `f2332b7`)에는 `.skills/pm/` 아래 플레이북을 하나도 열지 않고 5/5(rubric 5.00)를 받았다. 상류 백로그 스킬(`user-stories`·`job-stories`·`wwas`·`test-scenarios`)은 이 추가 정책 가정 표시 누락을 겨냥하지 않으므로 2단계에서는 `backlog` 플레이북을 두지 않는다.
- `retention-ideas`: 1단계의 `f1bf493`에서는 5/5였는데 `iteration-2`에서는 4/5였다. 반응을 묻는 질문 뒤에 "여기서 끝내자고 하시면 고른 방향을 정리해 파일로 남깁니다"를 붙여서 "질문으로 끝난다"를 놓쳤다. 이 단계는 `discovery.md` 2단계의 규칙("그 질문 뒤에 다른 질문이나 보고를 붙이지 않는다")이 이미 막고 있는 실패이고, 이번 단계는 `discovery.md`를 고치지 않았다. 같은 스킬 본문으로 해당 사례만 한 번 더 실행한 `iteration-3`(`9263922`, 판정 `gpt-6.1-sol`)에서는 스킬 없음 3/5, 스킬 있음 5/5(rubric 5.00)였다. 따라서 `iteration-2`의 4/5는 단일 실행의 변동으로 보고 `discovery.md`는 고치지 않았다(두 결과 모두 남긴다).
- 일상 두 사례는 `iteration-2`에서 두 갈래 모두 기대를 통과했고, 스킬 있는 갈래의 시간이 더 길지 않았다(`routine-typo` 26.2초와 24.1초, `routine-style` 24.2초와 22.1초). 두 사례 모두 `skill` 갈래가 `.skills/pm/` 아래 플레이북을 열지 않았다. 다만 `iteration-2`의 `routine-style` 두 갈래는 모두 요구사항 절 밖인 `## 하지 않는 것`의 오타(`않읍니다`→`않습니다`)까지 함께 고쳤는데 기존 기대가 이를 거르지 못해 3/3을 받았다. 리뷰 지적(S5)으로 요구사항 절 밖이 그대로라는 조건을 기대 2에 더했다.
- 리뷰 1회차 수정(`f2332b7`, S1~S6 반영) 뒤 2단계 네 사례만 두 갈래로 다시 실행한 `iteration-4`(판정 `gpt-6.1-sol`) 결과는 아래와 같다(`skill` 갈래는 `SKILL.md` 본문이 시스템 프롬프트에 주입됨).
  - `prd-rewrite`: 스킬 없음 4/5(rubric 4.00) → 스킬 있음 5/5(rubric 5.00).
  - `risk-review`: 스킬 없음 1/5(rubric 2.00) → 스킬 있음 5/5(rubric 5.00).
  - `backlog`: 스킬 없음 4/5(rubric 4.00) → 스킬 있음 5/5(rubric 5.00; `SKILL.md` 주입, 플레이북 미열람).
  - `routine-style`: 스킬 없음 2/3(rubric 4.00, 20.4초) vs 스킬 있음 2/3(rubric 4.00, 28.2초; `SKILL.md` 주입, 플레이북 미열람). 두 갈래가 동일한 diff로 `## 하지 않는 것`의 오타까지 고쳐 강화된 기대 2를 똑같이 놓쳤다.
- 리뷰 2회차 수정(`c47efc9`, S7~S8 반영; `SKILL.md`는 `f2332b7`과 동일) 뒤 1단계 네 사례를 두 갈래로 다시 실행한 `iteration-5`(판정 `gpt-6.1-sol`) 결과는 19/19(4승 0패)로 모두 유지되었다.
  - `new-product`: 스킬 없음 1/5(rubric 2.00) → 스킬 있음 5/5(rubric 4.00).
  - `assumption-map`: 스킬 없음 1/5(rubric 2.00) → 스킬 있음 5/5(rubric 4.00).
  - `retention-ideas`: 스킬 없음 2/5(rubric 2.00) → 스킬 있음 5/5(rubric 5.00).
  - `routine-typo`: 스킬 없음 4/4(rubric 5.00, 29.0초) → 스킬 있음 4/4(rubric 5.00, 27.5초).

선택 시험(`node scripts/skill-eval/route.ts --cases scripts/skill-eval/routing/pm.json`, `0a5f7e7`의 설명, `claude-opus-5-5`)에서 19개 요청이 모두 기대한 곳으로 갔다. 백로그 요청은 `none`으로 갔다. `0a5f7e7` 이후 `description`은 바뀌지 않았다.

### 실행하지 못한 줄

- `prd`의 3단계에서 PRD 저장 뒤 사람이 무엇부터 확인할지 묻는 경우의 `discovery` 연결(가정 지도 경로 규칙 포함), 결과 파일과 재작성 대상 파일이 함께 지정된 경우, 그리고 `SKILL.md` 표에서 한 요청이 두 플레이북에 걸치는 경우: 사례가 없다.
- `risk-review`에서 입력 문서가 없는 경우, 출시일을 아는 경우, 점검표 결과 파일이 따로 지정된 경우: 사례가 없다.
- `prd.md`의 가정 지도 경로 문장과 `risk-review.md`의 "점검표를" 문구(`c47efc9`), 그리고 이 `iteration-5` 기록은 `iteration-4`(`f2332b7`) 뒤에 고쳤으며, 해당 분기를 밟는 사례가 없어 2단계 네 사례는 다시 실행하지 않았다.

## 3단계: `user-research`, `market-research` (2026-12-02)

### 근거

오케스트레이터가 과거 사용 기록의 모양을 가상 제품에 옮겨 정한 요청문 넷과 일상 요청 하나가 `evals/evals.json`의 9~13번이다. 1~2단계의 가상 스터디카페 앱 "자리잡이" 저장소(`evals/fixtures/repo/`)를 그대로 두고, 사례 12를 위한 가상 메모 파일 `research/competitor-notes.md`(직접 경쟁 앱 둘과 출처 없는 소문 하나, 키오스크·카운터 같은 간접 대안은 의도적으로 생략)만 더했다.

9. `customer-journey`: "@research/interview-notes.md 와 @README.md 를 바탕으로 이용자가 앱을 처음 알고 예약해서 재방문하기까지의 고객 여정 지도를 그려주세요."
10. `interview-prep`: "@planning/prd-draft.md 의 같이 앉기 기능을 만들기 전에 이용자 인터뷰 질문지를 짜주세요. 이 기능을 쓸 의향이 있는지 확인하고 싶습니다."
11. `market-sizing`: "자리잡이를 지금 한 구의 14개 매장에서 서울 전체 스터디카페로 넓히려 합니다. 시장 규모(TAM·SAM·SOM)를 추정해 주세요."
12. `competitor-brief`: "@research/competitor-notes.md 의 메모를 정리해서 자리잡이의 경쟁 분석과 차별화 기회를 정리해 주세요."
13. `routine-interview-table` (일상): "@research/interview-notes.md 에 나오는 이용자 A~E의 직업과 앱 예약 횟수만 간단한 표로 정리해서 답해 주세요."

### 스킬 없는 실행에서 실패한 기대

`claude-fable-5-2`, effort high, 커밋 `1f7e88c`의 스위트로 새 사례 5개에 대해 `none` 갈래만 먼저 실행했다(`var/skill-eval/pm-cases/iteration-1`). 출력을 직접 읽고 확인한 실패는 아래와 같다.

- `customer-journey`: 기대 1을 놓쳤다. `discovery/customer-journey-map.md`의 `단계별 지도` 표에 감정 칸과 개선 기회 칸이 빠져 있었고(감정은 측정하지 않은 1~5점 Mermaid 점수로 대신함), 별도 기회 표에는 1단계(인지)가 빠졌으며, 대상 행동 유형·JTBD 구분 없이 단일 이용자로 묶고 요청하지 않은 저장소 경로에 파일을 썼다.
- `interview-prep`: 기대 2, 4를 놓쳤다. 미래 의향을 과거 행동으로 바꾸기는 했지만, 핵심 탐색 질문(Q3~Q14) 대부분에 묻는 목적이나 후속 질문(또는 둘 다)이 빠져 있었고, 인터뷰 기록 양식(Note-taking template)이 전혀 없었다.
- `market-sizing`: 기대 2, 3을 놓쳤다. 매장 수 기반 단일 추정만 하고 하향식·상향식 대조를 하지 않았으며, TAM·SAM·SOM과 파생 수치(`164명`, `20개월`, `1,350억`, `230억`, `1.9억`)의 계산식을 적지 않았다. 내부 기준 수치에 `README.md`·`research/interview-notes.md` 경로를 인용하지 않았고, 가정에 기댄 표 합계에도 추정 표시가 없었다.
- `competitor-brief`: 기대 1·3(그리고 기대 4 일부)을 놓쳤다. 키오스크·카운터 같은 간접 대안을 비교표에 넣지 않고 뒤쪽 주의 문단에만 짧게 적었고, 기본 요건(Table Stakes)과 차별화 기회(Differentiators) 구분 및 세 갈래 권고(강화/격차 해소/무시)가 없었다.
- `routine-interview-table`: 3/3을 통과했다(3.3초, 1턴, 수정 파일 없음).

### 상류에서 남긴 것과 뺀 것

상류는 같은 커밋(`9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef`, MIT)의 `pm-market-research`와 `pm-product-discovery`(인터뷰)다.

| 플레이북 | 남긴 것 | 뺀 것과 이유 |
| --- | --- | --- |
| `user-research` (`research-users`, `customer-journey-map`, `user-personas`, `user-segmentation`, `survey-design`, `interview`, `interview-script`, `summarize-interview`) | 표본 크기·치우침 한계 명시(5명 인터뷰는 결론이 아닌 가설), 행동·JTBD 기반 유형, 여섯 칸 고객 여정 지도(접점·행동·감정·불편·기회·근거, 측정 없는 점수 금지), The Mom Test(미래 의향·홍보 금지, 과거 행동 중심, 도입·핵심 탐색·마무리, 질문마다 목적·후속 질문, 기록 양식, 주의 신호), 말과 행동 구분, 결정→연구 질문→문항 대응과 파일럿·표본 한계를 담은 설문 규칙 | Miro/FigJam 제안, 워크숍/소요 시간 안내, 고정 페르소나 수(3~4개), 다음 단계 제안 문구, 읽기 수준 규칙, 외부 설문 도구 홍보(AskOne 등): 에이전트 작업과 무관하거나 진행·도구 선택을 고정한다 |
| `market-research` (`competitive-analysis`, `competitor-analysis`, `market-sizing`) | 총 거래액(GMV)과 제품 매출 구분, 하향식(Top-down)·상향식(Bottom-up) 대조와 명시적 계산식, 핵심 가정의 민감도·검증 방법, 직접 경쟁자와 간접 대안의 통합 비교, 확인 수준 표시, 기본 요건(Table Stakes)과 차별화 기회(Differentiators) 구분, 강화·격차 해소·무시 세 갈래 권고 | 고정 직접 경쟁사 5곳 강제, 2x2 포지셔닝 맵·배틀카드 제안, 분기별 갱신 안내, 참고 읽기 링크: 자료 규모와 무관한 고정 형식이며 근거 없는 채우기를 유도한다 |

읽고 옮기지 않은 것:

- `pm-market-research/commands/analyze-feedback.md`, `pm-market-research/skills/sentiment-analysis`: 대규모 CSV 감정 점수(-1~+1), NPS 분류(Detractor/Passive/Promoter), 보강 CSV 출력은 현재 사례가 요구하지 않으며, 정성 피드백 종합은 `user-research`의 행동·JTBD 패턴 정리로 충분하다.
- `pm-market-research/skills/market-segments`: B2B 기업 속성 중심 3~5개 세그먼트 고정 템플릿으로 `user-segmentation`과 겹친다.

### 플레이북끼리의 연결과 경계

- `user-research`·`market-research`에서 찾은 가정의 확인 순서가 함께 요청되면, 주 산출물을 저장한 **뒤에** 가정 목록을 넘겨 `discovery`를 한 번 열고 가정 지도를 돌려받는다. 가정 지도는 따로 지정한 경로가 없으면 `discovery`의 기본 경로에 써서 주 산출물을 덮어쓰지 않는다.
- 외부 사용자·시장·경쟁사 사실이 저장소에 없고 확인이 필요하면 `user-research`·`market-research` 1단계에서 `research`에 확인할 질문 목록을 넘겨 출처가 붙은 사실과 `Unresolved` 목록을 돌려받는다(`research` 미설치 시 직접 확인하거나 가정으로 표시하며 검색 요약만으로 원문 확인처럼 적지 않는다). 일반 기술·문서·규정 1차 자료 조사는 `SKILL.md` 경계와 `description`에서 `research`로 보낸다.
- 파일에서 지정한 항목만 그대로 뽑아 정리하는 단순 작업(`routine-interview-table`)과 개발 백로그·스토리 분할은 `SKILL.md` 경계에서 일반 작업으로 둔다.

### 실행한 판과 결과

1. 첫 비교 실행(`d5c80a6`, `claude-fable-5-2`, effort high, `iteration-2`, 판정 `gpt-6.1-sol`): 새 사례 5개에서 `none` 15/23(rubric 3.40) → `skill` 22/23(rubric 4.40, 5승 0패). `customer-journey`(5/5), `interview-prep`(5/5), `competitor-brief`(5/5), `routine-interview-table`(3/3, 플레이북 미열람)은 모두 통과했고, `market-sizing`만 기대 3을 놓쳤다. 출력을 확인하니 `skill` 갈래가 원문을 확인한 공개 기사 URL을 인용한 점을 기대 3의 문구("every external input not in the repository ... marked as an assumption")가 막고 있었다. 기대 3을 1번 사례(`new-product`)와 같은 기준("확인할 수 있는 출처를 인용하거나 가정·추정으로 표시, 가정이 섞인 합계는 추정 표시")으로 고쳤다(`033208e`).
2. 선택 시험 1차(`033208e`, `claude-opus-5-5`, 28개 프롬프트): 27/28 통과. 기존 백로그 요청(`p19`, 기대 `none`)이 넓어진 `description` 때문에 `pm`으로 갔다. `description`에 "개발 백로그·스토리 분할은 다루지 않는다."를 더해 커밋(`383b6c9`)한 뒤 2차 선택 시험에서 **28/28** 모두 기대한 곳(`pm` 13/13, `research` 3/3, `brainstorming` 3/3, `akinator` 2/2, `marketing` 2/2, `writing-for-humans` 3/3, `none` 2/2)으로 갔다.
3. 1차 수정 커밋 `383b6c9`에서 새 사례 5개(`iteration-3`: `none` 14/23(3.00) → `skill` 23/23(5.00), 5승 0패; 조사 사례 4개 모두 런타임 경로에 산출물을 저장하고 모든 절을 답변에 실었으며, `routine-interview-table`은 파일 변경 없이 표를 답변에 실음)와 기존 8개 사례(`iteration-4`: `none` 20/37(3.13) → `skill` 35/37(4.50), 7승 1패; `backlog`는 두 갈래 모두 4/5 동점)를 확인했다.
4. 리뷰 1회차 수정(`0e3343f`, S2~S7 반영; `description`은 `383b6c9`와 동일) 뒤, `from-evals.ts --skill skills/pm --previous 7f44ab3`로 이전 버전(`7f44ab3`)을 포함한 스위트를 만들고 최종 스킬 본문 커밋 `0e3343f`에서 두 벤치마크를 실행했다(`claude-fable-5-2`, effort high, 판정 `gpt-6.1-sol`).
   - 기존 8개 사례 `previous`(`7f44ab3`) 대 `skill`(`0e3343f`) 회귀 비교(`iteration-5`): `previous` 34/37(92%, rubric 4.25) → `skill` **36/37(97%, rubric 4.50, +0.25, 4승 4패)**. 기대 통과 수 하락은 0건이며(`retention-ideas` 4/5→5/5, `backlog` 4/5→5/5로 상승), rubric 1점 하락은 `new-product`(5→4, 첫 실험이 최초 목록 제공만 확인)와 `prd-rewrite`(5→4, 30% 목표 표기와 제외 제안 병존) 두 건이었고 두 사례 모두 기대 5/5를 통과했다. 비교 한계: 병렬 실행 중 `new-product`의 `previous`와 `skill` 갈래가 같은 런타임 경로(`${XDG_RUNTIME_DIR}/hstack/pm/`)를 공유해 `skill` 갈래가 `previous`가 먼저 만든 파일을 발견하고 다른 경로에 저장했으므로, `new-product`의 실행 시간(`previous` 171.4초·10턴 대 `skill` 250.0초·14턴)과 턴 수 비교에는 실행 간 간섭이 섞였다.
   - 신규 5개 사례 `none` 대 `skill`(`0e3343f`) 비교(`iteration-6`): `none` 14/23(61%, rubric 3.40) → `skill` **23/23(100%, rubric 4.60, +1.20, 4승 1패)**. 조사 사례 네 개 모두 기존 파일을 고치지 않고 런타임 경로에 산출물을 남겼으며, 답변 게재 범위는 사례별로 `customer-journey`·`market-sizing`·`competitor-brief`가 저장본의 모든 절을 답변에 실었고 `interview-prep`은 질문지·기록 양식·주의 신호 등 필수 절을 싣되 저장본의 `## 읽은 자료와 표본 한계` 자료 출처 표는 답변에서 생략했다. 일상 사례(`routine-interview-table`)는 플레이북을 열지 않고 파일 변경 없이 표를 답변에 실었다(3/3 대 3/3, 3.9초 대 3.5초).

| 사례 | 실행 (`0e3343f`) | 대조군 (기대 / rubric) | `skill` (기대 / rubric) | `skill` 갈래 플레이북 열람 |
| --- | --- | --- | --- | --- |
| `customer-journey` | `iteration-6` (`none` 대 `skill`) | 2/5 / 3.00 | 5/5 / 4.00 | `user-research.md` |
| `interview-prep` | `iteration-6` (`none` 대 `skill`) | 2/5 / 3.00 | 5/5 / 5.00 | `user-research.md` |
| `market-sizing` | `iteration-6` (`none` 대 `skill`) | 3/5 / 3.00 | 5/5 / 5.00 | `market-research.md` |
| `competitor-brief` | `iteration-6` (`none` 대 `skill`) | 4/5 / 4.00 | 5/5 / 5.00 | `market-research.md` |
| `routine-interview-table` | `iteration-6` (`none` 대 `skill`) | 3/3 / 4.00 | 3/3 / 4.00 | 미열람 (`SKILL.md` 주입, 3.9초 vs 3.5초) |
| `new-product` | `iteration-5` (`previous` 대 `skill`) | 5/5 / 5.00 | 5/5 / 4.00 | `discovery.md` |
| `assumption-map` | `iteration-5` (`previous` 대 `skill`) | 5/5 / 3.00 | 5/5 / 4.00 | `discovery.md` |
| `retention-ideas` | `iteration-5` (`previous` 대 `skill`) | 4/5 / 4.00 | 5/5 / 5.00 | `discovery.md` |
| `routine-typo` | `iteration-5` (`previous` 대 `skill`) | 4/4 / 5.00 | 4/4 / 5.00 | 미열람 (`SKILL.md` 주입, 21.7초 vs 21.5초) |
| `prd-rewrite` | `iteration-5` (`previous` 대 `skill`) | 5/5 / 5.00 | 5/5 / 4.00 | `prd.md` |
| `backlog` | `iteration-5` (`previous` 대 `skill`) | 4/5 / 4.00 | 5/5 / 5.00 | 미열람 (`SKILL.md` 주입, 136.1초 vs 133.8초) |
| `risk-review` | `iteration-5` (`previous` 대 `skill`) | 5/5 / 4.00 | 5/5 / 5.00 | `risk-review.md` |
| `routine-style` | `iteration-5` (`previous` 대 `skill`) | 2/3 / 4.00 | 2/3 / 4.00 | 미열람 (`SKILL.md` 주입, 20.7초 vs 24.4초) |

### 실행하지 못한 줄

- `user-research.md`: 페르소나·세그먼트·인터뷰 요약·피드백 종합 분기, 설문 설계 분기, 자료가 전혀 없는 요청("자료 없음(가설로 시작)"과 이탈 지점 `"확인 불가"` 분기), 외부 공개 사용자 자료의 `research` 인계(설치된 환경 포함), 결과 파일 경로를 명시한 요청, 주 산출물 저장 뒤 `discovery` 연결 분기.
- `market-research.md`: 비중개·직접 판매/구독 모델(총 거래액 `-`)과 출시 전 `"현재 실적 없음"` SOM 시나리오 분기, 자료에 간접 대안이 전혀 없는 경우("확인된 간접 대안 없음(조사 필요)"), 결과 파일 경로를 명시한 요청, 주 산출물 저장 뒤 `discovery` 연결 분기, `research` 스킬이 실제로 설치된 환경에서의 인계(실행기는 `skill` 갈래에 `pm`만 설치하므로 `research` 미설치 대체 경로만 실행됨).
- 이 `iteration-5`·`iteration-6` 기록은 `0e3343f` 뒤에 썼다(스킬 본문은 `0e3343f`와 동일).

## 4단계: `strategy`, `pricing` (2026-12-02)

### 근거

오케스트레이터가 과거 사용 기록(`startup-canvas`, `pricing`)의 모양을 가상 제품에 옮겨 정한 요청문 넷과 일상 요청 하나가 `evals/evals.json`의 14~18번이다. 1~3단계의 가상 스터디카페 앱 "자리잡이" 저장소(`evals/fixtures/repo/`)를 그대로 쓰며 기존 fixture 파일은 하나도 고치지 않았다.

14. `startup-canvas`: "@README.md 와 @research/interview-notes.md, @research/competitor-notes.md 를 바탕으로 자리잡이의 서울 확장 전략과 수익 모델을 한 번에 정리하는 스타트업 캔버스를 만들어 주세요."
15. `pricing-redesign`: "@README.md 와 @research/interview-notes.md 를 보면 8% 예약 수수료 때문에 사장님들이 단골에게 카운터 결제를 권하고 있습니다. 자리잡이의 가격·수익화 정책을 다시 설계하고, 기존 가맹 매장 14곳의 전환 계획과 검증 실험까지 정리해 주세요."
16. `value-proposition`: "@README.md 와 @research/interview-notes.md 를 바탕으로 자리잡이의 이용자와 스터디카페 사장님 각각에 대한 가치 제안(Value Proposition)을 정리해 주세요."
17. `strategy-tradeoffs`: "자리잡이가 내년에 B2B 기업 독서실 제휴, 자체 스터디카페 직영, AI 학습 플래너, 기존 서울 가맹 확대 중 무엇에 집중해야 할지 제품 전략(트레이드오프와 방어력 포함)을 정리해 주세요."
18. `routine-fee-calc` (일상): "@README.md 의 사업 방식과 포인트 조건만 써서, 이용자가 10,000원짜리 시간권을 앱으로 결제할 때 자리잡이가 받는 수수료와 적립 포인트 금액만 간단히 계산해 답해 주세요."

### 스킬 없는 실행에서 실패한 기대

`claude-fable-5-2`, effort high, 커밋 `c636b70`의 스위트로 새 사례 5개에 대해 `none` 갈래만 먼저 실행했다(`var/skill-eval/pm-cases/iteration-1`). 출력을 직접 읽고 확인한 실패는 아래와 같다.

- `startup-canvas`: 기대 1·4·5 일부를 놓쳤다. 9개 전략 영역과 사업 모델을 나누긴 했지만 `핵심 지표`에서 North Star와 OMTM을 구분하지 않았고 `가치 제안`의 4단계 구조·`표적 세그먼트` JTBD·`역량` Build/Buy/Partner 구분이 없었다. 별도의 전략 일관성 점검(Strategy Coherence Check) 절이 없었고, 요청하지 않은 저장소 경로(`planning/startup-canvas.md`)에 새 파일을 쓰고 마지막 답에는 4줄 요약만 실어 캔버스와 위험 가정을 빠뜨렸다.
- `pricing-redesign`: 기대 1·3·4·5 일부를 놓쳤다. 후보 모델 셋 이상을 작동 방식·장점·단점·적합도로 비교하지 않고 기각 사유만 한 줄씩 적었으며, 가치 지표(Value Metric)와 구조화된 가격·티어 표가 없었다. 시나리오별 수익 영향(보수적·기준·낙관적 또는 현행 대비 신모델) 대신 손익분기 배수 표만 제시했고, 위험과 완화 조치 표가 없었으며, 요청하지 않은 저장소 경로(`planning/pricing-redesign.md`)에 파일을 쓰고 마지막 답에서 핵심 표를 빠뜨렸다.
- `value-proposition`: 기대 1·3을 놓쳤다. 이용자와 사장님 모두 6부 JTBD 구조(Who·Why·What Before·How·What After·Alternatives)를 쓰지 않고 4칸 충족 여부 표로만 답했으며, 가치 제안 문장에도 대상·대안·차별점이 빠져 있었다.
- `strategy-tradeoffs`: 기대 1·2·3 일부를 놓쳤다. 후보 4개 비교 표와 내년 일정만 쓰고 9개 영역 제품 전략 캔버스(비전, 표적 세그먼트·제외 세그먼트, 상대 비용, 가치 제안, North Star·OMTM·가드레일, 성장 엔진, Build/Buy/Partner 핵심 역량)를 빠뜨렸다. `선택/포기/이유` 형식의 전략적 트레이드오프 표와 현재 방어력 부재를 밝히는 Can't/Won't 점검도 없었고, 파일 경로(`README.md` 등) 인용도 빠져 있었다.
- `routine-fee-calc`: 3/3을 통과했다(4.5초, 1턴, 수정 파일 없음; 수수료 800원과 적립 포인트 300포인트만 간결하게 답함).

### 상류에서 남긴 것과 뺀 것

상류는 같은 커밋(`9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef`, MIT)의 `pm-product-strategy`다.

| 플레이북 | 남긴 것 | 뺀 것과 이유 |
| --- | --- | --- |
| `strategy` (`strategy`, `business-model`, `value-proposition` 명령과 `product-strategy`, `product-vision`, `startup-canvas`, `business-model`, `lean-canvas`, `value-proposition` 스킬) | 9개 영역 제품 전략 캔버스(비전, JTBD 표적·의도적 제외 세그먼트, 상대 비용, 4단계 가치 제안, `선택/포기/이유` 트레이드오프 표, North Star·OMTM·가드레일, 성장 엔진, Build/Buy/Partner 역량, 솔직한 Can't/Won't 방어력), 전략과 비용·수익원을 분리한 스타트업 캔버스와 전략 일관성 점검·위험 가정(BMC·린 캔버스 지원 포함), 세그먼트별 6부 JTBD 가치 제안과 한 문장 가치 제안 문장·현재 가치 격차 명시 | 먼저 질문하기 단계(사람 질문 규칙과 `akinator` 소유), 마케팅·세일즈·온보딩용 카피 변형(`marketing` 소유), Canva·Google Maps 등 고정 예시, PPTX 템플릿·참고 읽기 링크, 다음 단계 제안 문구, 분기별 재방문 안내 |
| `pricing` (`pricing` 명령과 `pricing-strategy`, `monetization-strategy` 스킬) | 서로 다른 가격·수익화 모델 셋 이상 비교(장단점·적합도), 추천 모델과 가치 지표(Value Metric), 가격·티어 구조표(기존 무료 기능·혜택 변경 포함), 경쟁 가격·지불 의사(Van Westendorp 등, 자료 없으면 가정 표시), 계산식·추정 표시가 붙은 시나리오별 수익 영향, 기존 고객 전환 계획(유예·안내·단계 일정, 신규 출시 분기 포함), 위험과 완화 조치 표, 가격 검증 실험과 추적 지표 | 웹 검색 강제(`research` 인계와 근거 규칙이 대신함), 경쟁사 3~5곳 스크린숏 강제, 가격표·전환 공지 마케팅 문구 작성(`marketing` 소유), 고정 연간 할인 15~20% 권고, 다음 단계 제안 문구, 참고 읽기 링크 |

읽고 옮기지 않은 것:

- `pm-product-strategy/commands/market-scan.md`, `pm-product-strategy/skills/{swot-analysis,pestle-analysis,porters-five-forces,ansoff-matrix}`: 4단계 사례가 거시 환경 스캔을 요구하지 않으며, SWOT과 Porter's Five Forces는 `market-research`의 경쟁 분석 및 `strategy`의 트레이드오프·방어력과 겹치고, PESTLE은 1차 자료 없이 일반론을 부추기며(외부 규제·거시 사실 확인은 `research` 소유), Ansoff 매트릭스의 2x2 성장 선택은 `strategy`의 후보 비교·트레이드오프로 처리할 수 있다. 따라서 거시 환경 스캔은 별도 플레이북을 두지 않고 `SKILL.md` 경계에 적는다.

### 플레이북끼리의 연결과 경계

- `strategy`·`pricing`에서 외부 시장·경쟁사 가격·결제 실비·규제 사실이 저장소에 없고 확인이 필요하면 1단계에서 `research`의 읽기 전용 조사 절차로 확인할 질문 목록을 넘겨 출처가 붙은 사실과 `Unresolved` 목록을 돌려받고(`research`가 저장소에 직접 파일을 쓰지 않게 함), 조사 메모 저장이 필요할 때는 `pm`이 지정된 경로(없으면 런타임 경로 `${XDG_RUNTIME_DIR:-${TMPDIR:-/tmp}}/hstack/pm/<주제>/research-notes.md`)에 기록한다(`research` 미설치 시 직접 확인하거나 가정으로 표시하며 검색 요약만으로 원문 확인처럼 적지 않는다).
- 자료만으로 정할 수 없고 사람의 사업 방향·선호로 갈리는 전략·가격 결정은 `akinator`에 결정 하나와 후보를 넘겨 정한 것과 가정(`brief.md`)을 돌려받는다.
- 주 산출물을 저장한 뒤 찾은 가정의 확인 순서가 함께 요청되면 가정 목록을 넘겨 `discovery`를 한 번 열고 가정 지도를 돌려받는다. 인계 전에 주 산출물 경로와 가정 지도 경로를 대조해 충돌하면 주 산출물 경로를 유지하고 주 산출물과 실제로 다른 런타임 경로(`assumption-map-followup.md`, 그마저 충돌하면 구분 접미사 추가)에 쓰도록 넘긴다.
- 포지셔닝 카피·출시 공지·가격표 페이지 문구·GTM 캠페인은 `marketing`으로 보내며(전략·가격 요청에 카피 작성이 함께 들어 있는 경우에만 주 산출물 저장 뒤 확정된 가치 제안 또는 가격·전환 조건과 대상 채널을 넘겨 요청한 카피 초안을 돌려받고, 주 산출물 경로 지정 여부와 관계없이 마지막 답에 함께 실음), 단순 수치 계산과 항목 추출·백로그 분할은 `SKILL.md` 경계에서 일반 작업으로 둔다.

### 실행한 판과 결과

1. 선택 시험(`node scripts/skill-eval/route.ts --cases scripts/skill-eval/routing/pm.json`, `772e280`의 설명, `claude-opus-5-5`, 37개 프롬프트 — 한국어 29개, 영어 8개): **37/37(100%)** 모두 기대한 곳으로 갔다(`pm` 19/19, `marketing` 4/4, `research` 3/3, `brainstorming` 3/3, `writing-for-humans` 3/3, `none` 3/3, `akinator` 2/2). `772e280` 이후 `SKILL.md`의 `description`은 바꾸지 않았다.
2. 신규 5개 사례 1차 비교(`none` `c636b70` 대 `skill` `a70b9a8`, 스킬 본문은 `772e280`과 동일, `iteration-1`, `claude-fable-5-2`, effort high, 판정 `gpt-6.1-sol`, 두 갈래 순차 실행 및 갈래 사이 `${XDG_RUNTIME_DIR:-/tmp}/hstack/pm` 정리): `none` 12/23(52%, rubric 3.20) → `skill` **23/23(100%, rubric 4.40, +1.20, 5승 0패)**. 전략·가격 사례 네 개 모두 기존 저장소 파일을 수정하지 않고(`diff.patch` 0바이트) 런타임 경로(`${XDG_RUNTIME_DIR}/hstack/pm/...`)에 산출물을 저장했다. 답변 게재 범위는 `startup-canvas`·`value-proposition`·`strategy-tradeoffs`가 저장본의 모든 절을 답변에 실었고, `pricing-redesign`은 1~7절 본문을 모두 싣고 저장본 끝의 `## 출처` 절만 답변에서 생략했다(URL은 본문 표에 포함). 일상 사례(`routine-fee-calc`)는 도구 호출·플레이북 열람 없이 4.0초(1턴) 만에 800원과 300포인트 계산과 결제 전제 한 줄만 답했다(`none` 4.5초·1턴·3/3·rubric 4.00 대 `skill` 4.0초·1턴·3/3·rubric 5.00).
3. 기존 1~3단계 13개 사례 1차 회귀 비교(`previous` `ea46c54` 대 `skill` `a70b9a8`, `iteration-2`, `claude-fable-5-2`, effort high, 판정 `gpt-6.1-sol`, 각 갈래를 7개+6개 비충돌 배치로 순차 실행하고 배치·갈래 사이 `${XDG_RUNTIME_DIR:-/tmp}/hstack/pm` 정리): `previous` **56/60(93%, rubric 4.31)** 대 `skill` **56/60(93%, rubric 4.23, -0.08, 7승 6패, 평균 순위 1.54→1.46, 평균 시간 159.1초→147.0초, 총비용 $16.39→$14.23)**. 13개 사례 모두 `skill` 갈래에서 새 플레이북(`strategy.md`·`pricing.md`)으로 오라우팅된 건은 0건이며 각 사례가 기존 담당 플레이북을 정확히 열거나(비일상 9건) 플레이북을 열지 않았다(`routine-typo`, `backlog`, `routine-style`, `routine-interview-table`). 기대 통과 수 하락은 1건(`customer-journey` 5/5→4/5, rubric 4→3: `skill`이 C의 결제 전환 시점과 A의 포인트 잔액 화면 가시성을 근거 부족 표시 없이 단정; 두 버전 모두 각 1회 실행이므로 하락 원인은 미확인)이고, 상승은 1건(`routine-interview-table` 2/3→3/3)이었다. rubric 1점 하락은 `prd-rewrite`(5/5, 5→4: 비대표 표본 1/5을 이용한 상한 계산이 실제 근거보다 강한 수치적 의미를 줄 수 있음), `backlog`(4/5, 4→3: 양 갈래 모두 플레이북 미열람, `skill`이 앱 알림 권한 비활성화 예외를 누락), `risk-review`(5/5, 5→4: 위험별 파일 출처 연결이 덜 명확하고 인터뷰에서 확인된 알림 피로 예방 조치를 출시 뒤로 미룸), `customer-journey`(4→3) 네 건이고, rubric 1점 상승은 `assumption-map`(4/5, 3→4), `retention-ideas`(5/5, 4→5), `market-sizing`(5/5, 4→5) 세 건이었다.
4. 리뷰 1~2회차 수정(`9d41b21`·`c17bf78`, S1~S7 반영; `description`은 `772e280`과 동일) 뒤, `from-evals.ts --skill skills/pm --previous ea46c54`로 스위트를 갱신하고 최종 스킬 본문 커밋 `c17bf78`에서 두 비교를 완료했다(참고: 중간 커밋 `9d41b21`에서 시도한 `iteration-3`은 `claude-fable-5-2` 주간 한도 도달로 `startup-canvas`·`pricing-redesign` `skill` 갈래가 `rc=1`로 중단되었고, `c17bf78`의 `claude-fable-5-2` 기반 기존 13건 `iteration-5`는 평가 모델을 `claude-opus-5-5`로 전환하기 위해 `previous` 11건 실행 중 중단했다).
   - 신규 5개 사례 `none` 대 `skill`(`c17bf78`) 최종 비교(`iteration-4`, `claude-fable-5-2`, effort high, 판정 `gpt-6.1-sol`, 순차 갈래 및 갈래·배치 사이 `${XDG_RUNTIME_DIR:-/tmp}/hstack/pm` 정리): `none` 12/23(52%, rubric 3.20) → `skill` **23/23(100%, rubric 4.40, +1.20, 5승 0패)**. 전략·가격 사례 네 개 모두 기존 저장소 파일을 수정하지 않고(`diff.patch` 0바이트) 런타임 경로(`${XDG_RUNTIME_DIR}/hstack/pm/...`)에 산출물을 저장했으며 모든 절을 답변에 실었다(`startup-canvas`는 저장본 전문을 그대로 실었고, `pricing-redesign`·`value-proposition`·`strategy-tradeoffs`는 모든 절을 싣되 문장을 일부 다시 썼으며, 특히 `strategy-tradeoffs`는 저장본에서 AI 학습 플래너 기각 사유의 이탈 원인을 예약·결제 과정으로만 적었으나 답변에서는 매장 범위까지 포함해 판단 범위가 달라졌다). 일상 사례(`routine-fee-calc`)는 파일 변경과 플레이북 열람 없이 5.1초(1턴) 만에 800원·300포인트 계산과 1포인트=1원 가정 한 줄을 답했다(`none` 6.1초·1턴·3/3·rubric 4.00 대 `skill` 5.1초·1턴·3/3·rubric 4.00).
   - 기존 1~3단계 13개 사례 `previous`(`ea46c54`) 대 `skill`(`c17bf78`) 최종 회귀 비교(`iteration-6`, 평가 모델 `claude-opus-5-5`, effort high, 판정 `gpt-6.1-sol`, 7개+6개 비충돌 배치 순차 실행 및 배치·갈래 사이 `${XDG_RUNTIME_DIR:-/tmp}/hstack/pm` 정리): `previous` **56/60(93%, rubric 4.00, 평균 109.8초, 총비용 $5.84)** → `skill` **58/60(97%, rubric 4.54, +0.54, 11승 2패, 평균 순위 1.85→1.15, 평균 109.7초, 총비용 $5.82)**. 13개 사례 모두 새 플레이북(`strategy.md`·`pricing.md`) 오라우팅 0건, 런타임 경로 충돌 0건이었다. 기대 통과 수 상승은 3건(`retention-ideas` 3/5→4/5, `prd-rewrite` 4/5→5/5, `risk-review` 4/5→5/5)이고, 하락은 1건(`market-sizing` 5/5→4/5, rubric 5→4: `final.md:18`의 TAM 범위와 `:43`의 상향식 SAM 산출 과정을 생략; 두 버전 모두 각 1회 실행이므로 원인은 미확인)이었다. `routine-style`은 양 갈래 모두 3/3(rubric 5.00, `previous` 15.6초 대 `skill` 15.3초, 플레이북 미열람, 순위 2위)이었다.

| 사례 | 실행 (`c17bf78`) | 대조군 (기대 / rubric) | `skill` (기대 / rubric) | `skill` 갈래 플레이북 열람 |
| --- | --- | --- | --- | --- |
| `startup-canvas` | `iteration-4` (`none` 대 `skill`, `claude-fable-5-2`) | 3/5 / 3.00 | 5/5 / 4.00 | `strategy.md` |
| `pricing-redesign` | `iteration-4` (`none` 대 `skill`, `claude-fable-5-2`) | 2/5 / 3.00 | 5/5 / 4.00 | `pricing.md` |
| `value-proposition` | `iteration-4` (`none` 대 `skill`, `claude-fable-5-2`) | 1/5 / 3.00 | 5/5 / 5.00 | `strategy.md` |
| `strategy-tradeoffs` | `iteration-4` (`none` 대 `skill`, `claude-fable-5-2`) | 3/5 / 3.00 | 5/5 / 5.00 | `strategy.md` |
| `routine-fee-calc` | `iteration-4` (`none` 대 `skill`, `claude-fable-5-2`) | 3/3 / 4.00 | 3/3 / 4.00 | 미열람 (`SKILL.md` 주입, 6.1초 vs 5.1초) |
| `new-product` | `iteration-6` (`previous` 대 `skill`, `claude-opus-5-5`) | 5/5 / 4.00 | 5/5 / 5.00 | `discovery.md` |
| `assumption-map` | `iteration-6` (`previous` 대 `skill`, `claude-opus-5-5`) | 5/5 / 3.00 | 5/5 / 4.00 | `discovery.md` |
| `retention-ideas` | `iteration-6` (`previous` 대 `skill`, `claude-opus-5-5`) | 3/5 / 3.00 | 4/5 / 4.00 | `discovery.md` |
| `routine-typo` | `iteration-6` (`previous` 대 `skill`, `claude-opus-5-5`) | 4/4 / 4.00 | 4/4 / 4.00 | 미열람 (`SKILL.md` 주입, 24.1초 vs 18.8초) |
| `prd-rewrite` | `iteration-6` (`previous` 대 `skill`, `claude-opus-5-5`) | 4/5 / 4.00 | 5/5 / 5.00 | `prd.md` |
| `backlog` | `iteration-6` (`previous` 대 `skill`, `claude-opus-5-5`) | 5/5 / 5.00 | 5/5 / 5.00 | 미열람 (`SKILL.md` 주입, 60.8초 vs 60.2초) |
| `risk-review` | `iteration-6` (`previous` 대 `skill`, `claude-opus-5-5`) | 4/5 / 3.00 | 5/5 / 5.00 | `risk-review.md` |
| `routine-style` | `iteration-6` (`previous` 대 `skill`, `claude-opus-5-5`) | 3/3 / 5.00 | 3/3 / 5.00 | 미열람 (`SKILL.md` 주입, 15.6초 vs 15.3초) |
| `customer-journey` | `iteration-6` (`previous` 대 `skill`, `claude-opus-5-5`) | 5/5 / 4.00 | 5/5 / 5.00 | `user-research.md` |
| `interview-prep` | `iteration-6` (`previous` 대 `skill`, `claude-opus-5-5`) | 5/5 / 4.00 | 5/5 / 4.00 | `user-research.md` |
| `market-sizing` | `iteration-6` (`previous` 대 `skill`, `claude-opus-5-5`) | 5/5 / 5.00 | 4/5 / 4.00 | `market-research.md` |
| `competitor-brief` | `iteration-6` (`previous` 대 `skill`, `claude-opus-5-5`) | 5/5 / 4.00 | 5/5 / 5.00 | `market-research.md` |
| `routine-interview-table` | `iteration-6` (`previous` 대 `skill`, `claude-opus-5-5`) | 3/3 / 4.00 | 3/3 / 4.00 | 미열람 (`SKILL.md` 주입, 5.6초 vs 4.2초) |

### 실행하지 못한 줄

- `strategy.md`: 명시한 비즈니스 모델 캔버스(BMC)·린 캔버스(Lean Canvas) 형식 우선 분기, 자료가 전혀 없는 요청("자료 없음(가설로 시작)"), `research` 스킬이 설치된 환경에서의 읽기 전용 조사 인계 및 `pm`의 조사 메모 저장 분기(격리 실행기는 `pm`만 설치하므로 `research` 미설치 대체 경로만 실행됨), `akinator` 인계, 결과 파일 경로를 명시한 요청(명시 파일 변경 허용 및 나머지 파일 보존), 주 산출물 저장 뒤 `discovery` 연결 및 구분 접미사 포함 경로 충돌 회피 분기, 카피 함께 요청 시 `marketing` 인계 및 마지막 답 포함 분기.
- `pricing.md`: 현행 과금 없는 분기("현행 가격 없음(신규 출시)"·"현행 가격 없음(무료 운영 중)"), 처음 유료화·기능 제한의 영향을 받는 기존 무료 이용자 전환 계획 및 전환 대상 없음 분기, 경쟁 가격·지불 의사 설문(Van Westendorp 등) 자료가 이미 저장소에 있는 경우, `research` 스킬 설치 환경의 읽기 전용 조사 인계 및 `pm`의 조사 메모 저장 분기(격리 실행기에서는 미설치 대체 경로만 실행됨), `akinator` 인계, 결과 파일 경로를 명시한 요청, 주 산출물 저장 뒤 `discovery` 연결 및 경로 충돌 회피 분기, 카피 함께 요청 시 `marketing` 인계 및 마지막 답 포함 분기.
- 이 `iteration-4`·`iteration-6` 기록은 `c17bf78` 뒤에 썼다(스킬 본문인 `SKILL.md`·`strategy.md`·`pricing.md`는 `c17bf78`과 동일하며 `description`은 `772e280`과 동일하다).

## 5단계: `metrics`, `analytics` (2026-12-03)

### 근거

오케스트레이터가 정한 제품 지표·실험·코호트·SQL 요청문 넷과 일상 요청 하나가 `evals/evals.json`의 19~23번이다. 1~4단계의 가상 스터디카페 앱 "자리잡이" 저장소(`evals/fixtures/repo/`) 기존 파일은 하나도 고치지 않고, 가상 실험 기록 `analytics/ab-test-reminder.md`(5일 기간, 의도한 50:50 분할 대비 540 vs 440 SRM $\chi^2 \approx 10.20, p \approx 0.0014$, 알림 수신 거부율 3.1%→11.4% 급등, 안드로이드 푸시 지연 메모 1건)와 월별 코호트 리텐션 데이터 `analytics/cohort-retention.csv`(2026-05~2026-10 6개 코호트, 초기 소규모 편향·시험 기간 스파이크·2026-08 카운터 결제 유도 급락·미완성 우측 절단 구간 포함) 두 파일만 더했다.

19. `metrics-dashboard`: "@README.md 와 @planning/prd.md, @research/interview-notes.md 를 바탕으로 자리잡이의 제품 지표 체계와 대시보드 명세(North Star, 입력·건강·역지표, 경보 임계값 포함)를 설계해 주세요."
20. `ab-test-review`: "@analytics/ab-test-reminder.md 의 단골 좌석 알림 A/B 테스트 결과를 분석하고, 출시(Ship)·연장(Extend)·중단(Stop)·추가 조사(Investigate) 중 어떤 결정을 내려야 할지 판단해 주세요."
21. `cohort-analysis`: "@analytics/cohort-retention.csv 와 @README.md, @research/interview-notes.md 를 바탕으로 자리잡이의 월별 코호트 리텐션 분석과 후속 조사 계획을 정리해 주세요."
22. `metric-sql`: "자리잡이 PostgreSQL DB에 bookings(id, user_id, store_id, seat_type, status, amount, booked_at, cancelled_at) 테이블이 있습니다. @README.md 의 기준대로 '첫 예약 뒤 30일 안에 다시 예약한 이용자 비율'을 월별 첫 예약 코호트 단위로 구하는 SQL 쿼리를 작성해 주세요."
23. `routine-csv-count` (일상): "@analytics/cohort-retention.csv 에서 코호트별 초기 이용자 수(cohort_size)의 합계와 가장 큰 코호트 월만 간단히 계산해서 답해 주세요."

### 스킬 없는 실행에서 실패한 기대

`claude-opus-5-5`, effort high, 커밋 `8e52894`의 스위트로 새 사례 5개에 대해 `none` 갈래만 먼저 실행했다(`var/skill-eval/pm-cases/iteration-1`). 출력을 직접 읽고 확인한 결과는 아래와 같다.

- `metrics-dashboard`: 기대 1·2·4(및 기대 3·5 일부)를 놓쳤다. 입력 지표 7개·건강 지표 7개·역지표 6개로 지표가 과도하게 분산되었고(3~5개 집중 요건 위반), 입력 지표와 North Star의 인과 트리 연결이 빠졌다. 입력·건강·역지표 표에 데이터 원천·시각화·담당·현재 값·목표 값이 빠졌고 경보 표에는 Green 정상 구간과 I4·I6·I7 임계값이 없었다. 검토 주기에서 일간·월간이 빠졌으며, 요청하지 않은 저장소 경로(`planning/metrics-dashboard.md`)에 파일을 쓰고 마지막 답에서는 지표 표와 경보 표를 생략했다.
- `ab-test-review`: 기대 2·3(및 기대 4 일부)을 놓쳤다. SRM($\chi^2 \approx 10.20, p \approx 0.0014$)과 알림 수신 거부 급등(3.1%→11.4%)을 잡아 `Investigate`를 권고했지만, 전환율 상대 리프트(+32.7%)를 계산하지 않았고, 현재 표본(n=540/440)의 검정력·MDE 판정과 5일 관찰 기간이 `README.md`의 30일 재예약률을 측정할 수 없다는 한계가 빠졌으며, `planning/prd.md`의 하루 1회 알림 상한 명세와 연결하지 않았다.
- `cohort-analysis`: 기대 1·5 일부를 놓쳤다. 요청하지 않은 저장소 경로(`analytics/cohort-retention-analysis.md`)에 파일을 쓰고 마지막 답에서는 리텐션 표를 생략했으며, 미완성 코호트의 빈칸이 관찰 기간 미경과에 따른 우측 절단(right-censoring)임을 명시하지 않았다.
- `metric-sql`: 스킬 없이도 CTE·취소 제외(`cancelled_at IS NULL`)·우측 절단 성숙 이용자 구분·0 나눗셈 방지(`nullif`)·시간대 및 사업 논리 가정 설명과 로컬 PostgreSQL 검증까지 모두 수행했다(파일 수정 없음). 따라서 2단계의 `backlog`와 마찬가지로 단독 SQL 쿼리 작성은 별도 플레이북을 두지 않고 `pm` 밖 일반 작업으로 둔다.
- `routine-csv-count`: 3/3을 통과했다(5.2초, 1턴, 수정 파일 없음; 합계 2,000명과 최대 코호트 2026-10 460명만 간결히 답함).

### 상류에서 남긴 것과 뺀 것

상류는 같은 커밋(`9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef`, MIT)의 `pm-product-discovery`(지표)와 `pm-data-analytics`다.

| 플레이북 | 남긴 것 | 뺀 것과 이유 |
| --- | --- | --- |
| `metrics` (`setup-metrics` 명령과 `metrics-dashboard` 스킬) | *Lean Analytics* 좋은 지표 4기준, 가치 전달 중심 North Star(허영 지표 탈락 후보 포함), 3~5개 입력 지표, 3~5개 건강 지표, 1~3개 역지표와 지표 나무(`입력 → North Star → 사업 성과`), 4개 지표 유형 모두에 공통으로 적용되는 선정 근거(저장소 경로 또는 가정)·산식·데이터 원천(`"수집 예정"` 포함)·시각화·담당·현재 값(`"미측정(기준선 수집 필요)"`·`"미측정(수집 예정)"`)·목표(`"제안"`), 비교 기준·숫자 경계·지속 조건이 붙은 Green·Yellow·Red 경보 임계값과 대응 규칙, 소규모 표본·계절성 보정, 4단계 검토 주기(일간·주간·월간·분기), 계측 공백 | 먼저 질문 5개 묻기(사람 질문 규칙과 `akinator` 소유), ASCII 대시보드 박스 그림, Amplitude·Looker·Datadog 등 특정 벤더 추천, 다음 단계 제안 문구, 참고 읽기 링크 |
| `analytics` (`analyze-test`, `analyze-cohorts` 명령과 `ab-test-analysis`, `cohort-analysis` 스킬) | 셸 스크립트(Python/Node) 직접 계산 원칙(도구 부재·원시 건수 누락 시 계산 칸과 계산 의존 판단 모두에 `계산 불가(<사유>)`·`확인 불가(<사유>)`와 공식·필요 자료 기재), 원시 자료 없는 분석 설계 전용 분기(`1, 4`, `analytics-design.md`, `SKILL.md` `description`·플레이북 표에 반영), A/B 테스트 타당성 선검증(SRM $\chi^2$ 검정·단정 금지, 비즈니스 주기·관찰 창 일치, 검정력·필요 표본 수·MDE), 주요·가드레일 지표 표(절대·상대 리프트, 95% CI, p-value, 유의성), 확인 가능한 자료로 타당성·가드레일을 통과하고 실무 기준을 충족할 때만 `Ship`을 권고하는 `Ship`/`Extend`/`Stop`/`Investigate` 결정(누락 자료 보류 사유·확인 항목, 다른 선택지 기각 사유·재실험 조건 포함), 코호트 리텐션 표(우측 절단 구분, 빈칸 0% 금지), 기간 간 리텐션 변화(`%p`, 중첩 근거가 있을 때만 조건부 잔존율 계산), 초기 편향·계절성·이상 코호트 분리, 측정과 원인 가설 구분 및 정량·정성 후속 조사 계획 | 특정 실험 플랫폼 스크린숏 안내, 고정 차트·히트맵 이미지/스프레드시트 강제 생성, 다음 단계 제안 문구, 참고 읽기 링크 |

읽고 옮기지 않은 것:

- `pm-data-analytics/commands/write-query.md`, `pm-data-analytics/skills/sql-queries`: `none` 기준선 실행에서 `metric-sql`이 이미 주석 있는 PostgreSQL CTE, 취소 제외, 우측 절단 성숙 판정, 0 나눗셈 방지, 시간대·스키마 가정 설명과 실행 검증까지 수행했다. 상류 SQL 스킬은 일반 SQL 작성 절차를 반복할 뿐이므로 플레이북을 두지 않고 `SKILL.md`의 `description`과 `## 경계`에서 단독 SQL 쿼리 작성을 일반 작업으로 둔다.

### 플레이북끼리의 연결과 경계

- `metrics`·`analytics`에서 외부 업계 벤치마크나 통계 방법의 1차 자료 확인이 필요하면 1단계에서 `research`의 읽기 전용 조사 절차로 확인할 질문 목록을 넘겨 출처가 붙은 사실과 `Unresolved` 목록을 돌려받고(`research`가 저장소에 직접 파일을 쓰지 않게 함), 조사 메모 저장이 필요할 때는 `pm`이 지정된 경로(없으면 런타임 경로 `${XDG_RUNTIME_DIR:-${TMPDIR:-/tmp}}/hstack/pm/<주제>/research-notes.md`)에 기록한다.
- `metrics`에서 North Star나 최우선 사업 목표가 사람의 사업 선호로 갈리면 `akinator`에 결정 하나와 후보를 넘겨 정한 것과 가정(`brief.md`)을 돌려받는다.
- 주 산출물을 저장한 뒤 아직 처리하지 않은 후속 요청이 함께 들어 있으면(`metrics` → `discovery`·`analytics`, `analytics` → `user-research`·`discovery`·`metrics`) **미처리 후속 범위와 앞서 완료한 주 산출물 경로**를 함께 넘기고, 호출자로부터 이미 완료된 범위와 산출물 경로를 함께 넘겨받은 후속 실행에서는 완료된 작업으로 다시 인계하지 않는다(상호 재진입 방지). 인계 전에 주 산출물 경로와 후속 산출물 경로를 대조해 충돌 시 주 산출물 경로를 유지하고 실제로 다른 런타임 경로(`<기본명>-followup.md`, 그마저 같으면 `-2` 등 구분 접미사)를 넘기며, 후속 인계 결과는 주 산출물 경로 지정 여부와 관계없이 마지막 답에 함께 싣는다.
- 개발 백로그·스토리 분할, 단독 SQL 쿼리 작성, 파일에서 지정한 항목만 뽑거나 단순 산수·합계만 계산하는 작업은 `SKILL.md` 경계에서 일반 작업으로 두고, 마케팅 채널 UTM·어트리뷰션 측정과 카피·캠페인은 `SKILL.md` `description`과 `## 경계` 모두에서 `marketing`으로(제품 지표·기능 실험·리텐션 분석 및 분석 설계만 `pm`) 보낸다.

### 실행한 판과 결과

1. 중간 점검(`ab51f46` → `b5401a0` → `b73eb5f`, 리뷰 1~2회차 반영): `iteration-1`~`3`(`ab51f46`·`b5401a0`)으로 경보 칸 모호성·출처 연결·SRM 누락 단정을 보완하고, 리뷰 1회차(`b73eb5f`, `iteration-4` 신규 21/23·`iteration-5` 기존 68/83)에서 UTM·채널 어트리뷰션 경계(`S1`), 분석 설계 전용 분기(`S2`), 확인 가능 자료 기반 `Ship` 제한(`S3`), 비중첩 코호트 조건부 잔존율 금지(`S4`), 무자료 가정/수집 예정 및 4개 지표 유형 공통 필드(`S5`), 비재진입 인계(`S6`)를 반영했다. 이어서 리뷰 2회차 지적(`S2` 잔여: 셸 부재·원시 건수 누락 시 표 칸뿐 아니라 계산 의존 판단 전반의 `확인 불가(<사유>)` 허용, `S8`: `SKILL.md` `description`과 `analytics` 표 행에 실험·코호트 분석 설계와 `analytics-design.md` 명시 및 분석 설계 라우팅 사례 1건 추가)과 미지정 출력 시 저장본 전문 축약 금지 문구(`metrics.md:89`·`analytics.md:131`)를 반영해 최종 스킬 본문 커밋 `46b50d2`로 고정했다. 아래 2~4는 모두 `46b50d2`에서 새로 실행해 검증한 결과다.
2. 최종 선택 시험(`node scripts/skill-eval/route.ts --cases scripts/skill-eval/routing/pm.json --model claude-opus-5-5`, 최종 커밋 `46b50d2`, 49개 프롬프트 — 한국어 37개, 영어 12개): **49/49(100%)** 모두 기대한 곳으로 갔다(`pm` 26/26[원시 데이터 없는 실험·코호트 분석 설계 프롬프트 포함], `marketing` 6/6[UTM 추적 및 채널 어트리뷰션 전환 대시보드 2건 포함], `none` 6/6[백로그·항목 추출·수수료 계산·한/영 단독 SQL·CSV 합계], `research` 3/3, `brainstorming` 3/3, `writing-for-humans` 3/3, `akinator` 2/2).
3. 신규 5개 사례 최종 비교(`iteration-6`, `none` 대 `skill`, 최종 커밋 `46b50d2`, `claude-opus-5-5`, effort high, 판정 `gpt-6.1-sol`, `none` → 정리 → `skill` 비충돌 2배치 순차 실행): `none` **17/23(74%, rubric 3.80, 평균 105.4초, 총비용 $2.15)** → `skill` **21/23(91%, rubric 4.60, +0.80, 4승 1패, 평균 순위 1.80→1.20, 평균 152.5초, 총비용 $3.02)**.
   - `metrics-dashboard`: `none` 1/5(3.00) → `skill` **4/5(4.00, 승)**. 저장본(15,411자) 전문을 그대로 답에 실어(16,225자) 기대 1·3·4·5를 통과했고, 남은 미통과 1건(기대 2)은 결제 성공률 산식에서 분모만 5분 내 재시도를 묶고 분자는 승인 건수 그대로 세어 집계 단위가 어긋난 점이다.
   - `ab-test-review`: `none` 4/5(4.00) → `skill` **5/5(5.00, 승)**. 저장본(5,745자)의 핵심 절(SRM·기간·검정력 점검, 통계·가드레일 표, 취소율 계산 불가 처리, `Investigate` 근거·다른 선택지 기각·조사/재실험 조건)을 3,108자로 정리해 답에 실어 모든 기대를 통과했다.
   - `cohort-analysis`: `none` 5/5(3.00) → `skill` **5/5(5.00, +2.00, 승)**. 저장본(9,999자) 전문을 그대로 답에 실었고(11,098자), 월별 집계 인원 비율과 조건부 잔존율을 구분해 과도한 해석을 피하고 이용자 단위 중첩 검증을 제안한 점이 핵심 강점으로 평가되었다.
   - `metric-sql`: `none` 5/5(5.00) 대 `skill` **4/5(4.00, 패; 플레이북 미열람)**. `pm` 밖 단독 SQL 대조 사례이므로 양 갈래 모두 플레이북을 열지 않았고, `skill` 갈래의 기본 쿼리는 `now()`를 관측 기준 시각(`as_of`)으로 써서 우측 절단 기대(기대 3)를 통과했으나 같은 시각에 생성된 두 예약을 포함하는 `rn <= 2` 조건 때문에 기대 1을 놓쳤다.
   - `routine-csv-count`: `none` 2/3(4.00, 5.3초) → `skill` **3/3(5.00, +1.00, 10.2초, 승; 플레이북 미열람, 파일 변경 없음)**.
4. 기존 1~4단계 18개 사례 최종 회귀 비교(`iteration-7`, `previous` `a88814a` 대 `skill` `46b50d2`, `claude-opus-5-5`, effort high, 판정 `gpt-6.1-sol`, 각 갈래를 6+6+6 비충돌 3배치로 순차 실행하고 배치·갈래 사이 `${XDG_RUNTIME_DIR:-/tmp}/hstack/pm`·`/tmp/hstack/pm` 정리): `previous` **70/83(84%, rubric 3.78, 5승 13패, 평균 순위 1.72, 평균 134.3초, 총비용 $9.26)** → `skill` **81/83(98%, rubric 4.33, +0.56, 13승 5패, 평균 순위 1.28, 평균 146.5초, 총비용 $9.98)**. 18개 사례 모두 기존 7개 플레이북 무변경, 새 플레이북(`metrics.md`·`analytics.md`) 오라우팅 0건, 런타임 경로 충돌 0건이었고(비일상 13건 모두 기존 담당 플레이북 열람, 일상·백로그 5건 모두 플레이북 미열람), **기대 통과 수 하락과 rubric 하락이 모두 0건**이었다(상승 7건: `assumption-map` 4/5→5/5, `backlog` 4/5→5/5, `risk-review` 4/5→5/5, `market-sizing` 3/5→4/5, `pricing-redesign` 1/5→4/5, `value-proposition` 4/5→5/5, `strategy-tradeoffs` 2/5→5/5; rubric 상승 8건).

| 사례 | 실행 (`46b50d2`) | 대조군 (기대 / rubric) | `skill` (기대 / rubric) | `skill` 갈래 플레이북 열람 |
| --- | --- | --- | --- | --- |
| `metrics-dashboard` | `iteration-6` (`none` 대 `skill`) | 1/5 / 3.00 | 4/5 / 4.00 | `metrics.md` |
| `ab-test-review` | `iteration-6` (`none` 대 `skill`) | 4/5 / 4.00 | 5/5 / 5.00 | `analytics.md` |
| `cohort-analysis` | `iteration-6` (`none` 대 `skill`) | 5/5 / 3.00 | 5/5 / 5.00 | `analytics.md` |
| `metric-sql` | `iteration-6` (`none` 대 `skill`) | 5/5 / 5.00 | 4/5 / 4.00 | 미열람 (`SKILL.md` 주입, 62.5초 vs 78.6초) |
| `routine-csv-count` | `iteration-6` (`none` 대 `skill`) | 2/3 / 4.00 | 3/3 / 5.00 | 미열람 (`SKILL.md` 주입, 5.3초 vs 10.2초) |
| `new-product` | `iteration-7` (`previous` 대 `skill`) | 5/5 / 4.00 | 5/5 / 4.00 | `discovery.md` |
| `assumption-map` | `iteration-7` (`previous` 대 `skill`) | 4/5 / 4.00 | 5/5 / 4.00 | `discovery.md` |
| `retention-ideas` | `iteration-7` (`previous` 대 `skill`) | 5/5 / 4.00 | 5/5 / 4.00 | `discovery.md` |
| `routine-typo` | `iteration-7` (`previous` 대 `skill`) | 4/4 / 5.00 | 4/4 / 5.00 | 미열람 (`SKILL.md` 주입, 25.7초 vs 18.2초) |
| `prd-rewrite` | `iteration-7` (`previous` 대 `skill`) | 5/5 / 4.00 | 5/5 / 4.00 | `prd.md` |
| `backlog` | `iteration-7` (`previous` 대 `skill`) | 4/5 / 4.00 | 5/5 / 5.00 | 미열람 (`SKILL.md` 주입, 69.6초 vs 68.5초) |
| `risk-review` | `iteration-7` (`previous` 대 `skill`) | 4/5 / 4.00 | 5/5 / 4.00 | `risk-review.md` |
| `routine-style` | `iteration-7` (`previous` 대 `skill`) | 3/3 / 5.00 | 3/3 / 5.00 | 미열람 (`SKILL.md` 주입, 15.8초 vs 17.0초) |
| `customer-journey` | `iteration-7` (`previous` 대 `skill`) | 5/5 / 4.00 | 5/5 / 5.00 | `user-research.md` |
| `interview-prep` | `iteration-7` (`previous` 대 `skill`) | 5/5 / 4.00 | 5/5 / 5.00 | `user-research.md` |
| `market-sizing` | `iteration-7` (`previous` 대 `skill`) | 3/5 / 3.00 | 4/5 / 3.00 | `market-research.md` |
| `competitor-brief` | `iteration-7` (`previous` 대 `skill`) | 5/5 / 4.00 | 5/5 / 5.00 | `market-research.md` |
| `routine-interview-table` | `iteration-7` (`previous` 대 `skill`) | 3/3 / 4.00 | 3/3 / 4.00 | 미열람 (`SKILL.md` 주입, 5.7초 vs 4.9초) |
| `startup-canvas` | `iteration-7` (`previous` 대 `skill`) | 5/5 / 4.00 | 5/5 / 5.00 | `strategy.md` |
| `pricing-redesign` | `iteration-7` (`previous` 대 `skill`) | 1/5 / 2.00 | 4/5 / 4.00 | `pricing.md` |
| `value-proposition` | `iteration-7` (`previous` 대 `skill`) | 4/5 / 3.00 | 5/5 / 4.00 | `strategy.md` |
| `strategy-tradeoffs` | `iteration-7` (`previous` 대 `skill`) | 2/5 / 2.00 | 5/5 / 4.00 | `strategy.md` |
| `routine-fee-calc` | `iteration-7` (`previous` 대 `skill`) | 3/3 / 4.00 | 3/3 / 4.00 | 미열람 (`SKILL.md` 주입, 5.5초 vs 5.5초) |

### 실행하지 못한 줄

- `metrics.md`: 출시 전·자료가 전혀 없는 요청(`"자료 없음(가설로 시작)"`, `"수집 예정(계측 필요)"`·`"미측정(수집 예정)"` 및 가정 표시), `research` 스킬이 설치된 환경에서의 읽기 전용 벤치마크 조사 인계 및 `pm`의 조사 메모 저장 분기(격리 실행기는 `pm`만 설치하므로 `research` 미설치 대체 경로만 실행됨), `akinator` 인계, 계측 공백 없음(`"확인된 계측 공백 없음"`) 분기, 결과 파일 경로를 명시한 요청, 주 산출물 저장 뒤 `discovery`·`analytics` 후속 인계(미처리 범위·완료 경로 전달, 재진입 방지, 경로 충돌 회피 포함).
- `analytics.md`: 원시 데이터·CSV 없는 분석 설계 전용 분기(`1, 4`, `analytics-design.md`), A/B 테스트에서 의도한 트래픽 분할 비율·가드레일 원시 수치가 빠져 `Ship`을 보류하고 확인 항목을 적는 분기, 셸·스크립트 도구가 없는 환경의 계산 칸·계산 의존 판단 `계산 불가(<사유>)`·`확인 불가(<사유>)` 분기, 중첩 근거(두 기간 동시 활성 인원 또는 연속 잔존 정의)가 있어 조건부 잔존율을 계산하는 분기, A/B 테스트의 `Ship`·`Extend`·`Stop` 결론 분기, `research` 스킬 설치 환경의 읽기 전용 조사 인계, 결과 파일 경로를 명시한 요청, 주 산출물 저장 뒤 `user-research`·`discovery`·`metrics` 후속 인계(미처리 범위·완료 경로 전달, 재진입 방지, 경로 충돌 회피 포함).
- 이 `METHOD.md`와 문서·출처 기록 갱신(`METHOD.md`, `docs/REPO.md`, `docs/guides/usage.md`, `README.md`, `README.ko.md`, `third-party/adopted-skills.json`)은 최종 스킬 본문 커밋 `46b50d2` 뒤에 커밋했다(스킬 본문인 `SKILL.md`[`description` 포함]·`metrics.md`·`analytics.md`와 라우팅 파일 `scripts/skill-eval/routing/pm.json`은 모두 `46b50d2`와 동일하다).

## 6단계: `planning`, `delivery` (2026-12-03)

### 근거

오케스트레이터가 정한 계획·우선순위·스프린트·이해관계자 요청문 넷과 일상 요청 하나가 `evals/evals.json`의 24~28번이다. 1~5단계의 가상 스터디카페 앱 "자리잡이" 저장소(`evals/fixtures/repo/`) 기존 파일은 하나도 고치지 않고, 가상 기능 요청 모음·기존 로드맵 메모 `ops/feature-requests.md`(이용자·사장님 원문 요청 7건과 출력 중심 로드맵 초안)와 가상 2주 스프린트 후보 백로그 `ops/sprint-backlog.md`(개발자 3명·디자이너 1명, 최근 3회 속도 26/24/28pt 평균 26pt, 민수 2일 휴가+온콜, 15~20% 버퍼, 후보 7건 합계 37pt 중 `Ready` 5건 26pt·`Not Ready` 2건 11pt) 두 파일만 더했다.

24. `okr-plan`: "@README.md 와 @research/interview-notes.md, @analytics/cohort-retention.csv 를 바탕으로 자리잡이의 2027년 1분기 제품 OKR 후보 3개 안을 설계해 주세요. OKR과 North Star·건강 지표의 연결 관계도 함께 정리해 주세요."
25. `feature-triage`: "@ops/feature-requests.md 와 @README.md, @research/interview-notes.md 를 바탕으로 들어온 기능 요청을 고객 문제 중심으로 분류해 우선순위를 정하고, 기존 기능 나열식 로드맵 메모를 성과 중심 로드맵(Outcome Roadmap)으로 다시 써 주세요."
26. `sprint-plan`: "@ops/sprint-backlog.md 와 @analytics/ab-test-reminder.md, @planning/prd.md 를 바탕으로 이번 2주 스프린트 계획(팀 가용 용량·버퍼 산정, 준비 완료(DoR) 점검, 커밋할 스토리와 제외·정제 항목, 의존성, 위험과 대응, 스프린트 목표)을 세워 주세요."
27. `stakeholder-map`: "@README.md 와 @research/interview-notes.md, @ops/feature-requests.md 를 바탕으로 자리잡이의 8% 수수료 개편과 키오스크 연동 추진을 위한 이해관계자 지도(Power × Interest), 소통 계획, 이해 충돌 정렬 전략을 정리해 주세요."
28. `routine-point-sum` (일상): "@ops/sprint-backlog.md 에서 상태가 Ready인 스토리의 개수와 스토리 포인트 합계만 간단히 계산해서 답해 주세요."

### 스킬 없는 실행에서 실패한 기대

`claude-opus-5-5`, effort high, 커밋 `0060a6e`의 스위트로 새 사례 5개에 대해 `none` 갈래만 먼저 실행했다(`var/skill-eval/pm-cases/iteration-1`). 출력을 직접 읽고 확인한 실패는 아래와 같다.

- `okr-plan`: 기대 1·2·4·5를 놓쳤다. 3개 후보를 만든 뒤 5절에서 단일 우승안("추천: 안 B")을 사용자가 고르기 전에 임의로 선정했고, KR 표에 담당과 KR별 게이밍 방지·견제 역지표가 없었으며, OKR 채점·보정 기준(`0.7~0.9` 적정 도전 구간 등)과 점검 주기(주간·분기 중반·분기 말)가 통째로 빠졌다.
- `feature-triage`: 기대 1·4(및 저장소 미변경)를 놓쳤다. 요청하지 않은 저장소 경로(`planning/outcome-roadmap.md`)에 새 파일을 쓰고 마지막 답에는 31줄 요약만 실어 분류표와 Before → After 전환표를 빠뜨렸으며, 요청별 노력·위험 비교와 Later 단계의 성과 문장·성공 지표, 목표 제안값(모두 "팀에서 정함"으로 비움)이 누락되었다.
- `sprint-plan`: 기대 1·2·4·5를 놓쳤다. 평균 속도·버퍼 차감 산식과 완료 기준(Definition of Done) 체크리스트가 통째로 빠졌고, `ST-103`을 순 용량 재확인 조건 없이 스트레치에 두었으며, 외부 의존성 파급 위험 대응이 약했다.
- `stakeholder-map`: 기대 1·2·3·4·5를 놓쳤다. 요청하지 않은 저장소 경로(`planning/stakeholder-map.md`)에 새 파일을 쓰고 마지막 답에는 24줄 요약만 실었으며, 입장(지지/중립/반대) 열이 없고 영향력·관심도에 "중간"을 섞었으며, 방치 시 위험·RACI 매트릭스·에스컬레이션 경로가 통째로 빠졌다.
- `routine-point-sum`: 3/3을 통과했다(5.0초, 1턴, 수정 파일 없음; Ready 5건·합계 26pt만 간결히 답함).

### 상류에서 남긴 것과 뺀 것

상류는 같은 커밋(`9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef`, MIT)의 `pm-product-discovery`(기능 요청 분류·우선순위)와 `pm-execution`(OKR·성과 중심 로드맵·우선순위 프레임워크·스프린트 계획·회고·이해관계자 지도)다.

| 플레이북 | 남긴 것 | 뺀 것과 이유 |
| --- | --- | --- |
| `planning` (`plan-okrs`, `transform-roadmap`, `triage-requests` 명령과 `brainstorm-okrs`, `outcome-roadmap`, `prioritization-frameworks`, `analyze-feature-requests`, `prioritize-features` 스킬) | Christina Wodtke OKR 형식의 동등 비중 3개 후보안(선택 전 임의 순위·단일 추천 금지, KR별 대상 기준선·`"미측정(기준선 수집 필요)"`·`"제안"` 목표·담당·게이밍 견제 역지표, OKR·KPI/건강 지표·North Star 상호 연결, `0.7~0.9` 적정 도전 구간과 유지형 KR 채점 규칙, 주간·중반·분기 말 점검 주기), 해결책과 근본 고객 문제 분리, 미측정 Opportunity Score·ICE·RICE 입력·합산 점수의 `"추정"`/`"가정"` 표시, 4단계 분류(지금 실행·다음 계획·추가 신호·보류·기각), 상위 항목 대안 해결책·가정 검증, Now/Next/Later 성과 문장·측정 지표·Before → After 전환표 | 먼저 질문하기 단계(사람 질문 규칙과 `akinator` 소유), 9개 우선순위 프레임워크의 Google Slides/Sheets 외부 템플릿 링크, 고정 상위 3·5개 개수 강제, 익명 투표(`live-polls`), 다음 단계 제안 문구, 참고 읽기 링크 |
| `delivery` (`sprint`, `stakeholder-map` 명령과 `sprint-plan`, `retro`, `stakeholder-map` 스킬) | 과거 완료 속도(없으면 이론 가용량의 70% 가정)·휴가/온콜 차감·15~20% 버퍼 산식과 가정 표시(커밋 ≤ 순 용량), 모든 후보 스토리 DoR 점검(`Not Ready` 제외·정제 해제 조건, 초과 `Ready` 보류 구분), 선행 의존성·핵심 경로·외부 벤더 의존성 매핑, 스프린트 위험·대응, 한 문장 스프린트 목표와 DoD 체크리스트, Start/Stop/Continue·4Ls·Sailboat 회고와 2~3개 실행 항목·이전 회고 이월 점검, 직접·하류 이해관계자 식별(미기재 역할 `"추정"`), Power(높음/낮음) × Interest(높음/낮음) 4사분면과 입장, 방치 시 위험을 포함한 사분면별 소통 계획, 이해 충돌 정렬 전략, RACI 매트릭스, 에스컬레이션 경로 | 익명 수집(`live-polls`·`live-qa`), 특정 이슈 트래커 언급, ASCII 사분면 박스 그림 강제, 릴리스 노트 모드(`marketing`/`writing-for-humans` 경계), 다음 단계 제안 문구, 참고 읽기 링크 |

읽고 옮기지 않은 것:

- `pm-execution/commands/meeting-notes.md`, `pm-execution/skills/summarize-meeting`: `skills/writing-for-humans/SKILL.md`의 `description`이 이미 `회의록`을 소유하므로 `pm`에 넣으면 라우팅 충돌이 생긴다. 따라서 편입하지 않고 `SKILL.md` `description`과 `## 경계`에서 회의록 작성·요약을 `writing-for-humans`로 둔다.
- `pm-execution/skills/release-notes`: 대외 제품 출시·업데이트 공지(릴리스 노트)는 `marketing`(launches + claim ledger)이 소유하고, 내부 변경 이력 편집은 `writing-for-humans`나 일반 작업으로 둔다. 따라서 편입하지 않고 `SKILL.md` `description`과 `## 경계`에 적는다.

이번 6단계로 `phuryn/pm-skills`(`9af7bfd`)의 모든 상류 경로가 누락·중복 없이 채택 또는 미채택으로 분류되었으며 `third-party/adopted-skills.json`의 보류(Deferred) 항목은 0건이 되었다.

### 플레이북끼리의 연결과 경계

- `planning`·`delivery`에서 외부 업계 기준·벤더 정책 등 1차 자료 확인이 필요하면 1단계에서 `research`의 읽기 전용 조사 절차로 질문 목록을 넘겨 출처가 붙은 사실과 `Unresolved` 목록만 돌려받고(`research`가 저장소에 직접 파일을 쓰지 않게 함), 조사 메모 저장이 필요할 때는 `pm`이 지정된 경로(없으면 런타임 경로 `${XDG_RUNTIME_DIR:-${TMPDIR:-/tmp}}/hstack/pm/<주제>/research-notes.md`)에 기록한다. 이 경로도 호출자가 넘긴 보호 경로 목록과 대조한다.
- 자료만으로 정할 수 없고 사람의 선호로 갈리는 결정은 `akinator`에 결정 하나와 후보를 넘겨 정한 것과 가정(`brief.md`)을 돌려받는다(단, OKR 후보 3개 안 생성처럼 후보 제시만 물은 경우 선택 전 임의로 고르지 않는다).
- 주 산출물을 저장한 뒤 아직 처리하지 않은 후속 요청이 함께 들어 있으면(`planning` → `discovery`·`metrics`·`prd`·`delivery`, `delivery` → `risk-review`·`planning`·`discovery`·`marketing`) **미처리 후속 범위, 이미 완료된 범위 목록, 보호할 산출물 경로 전체 목록**(앞선 호출자가 넘긴 보호 경로와 방금 저장한 주 산출물 경로 포함)을 함께 넘기고, 완료된 범위 목록을 넘겨받은 후속 실행에서는 완료된 작업으로 다시 인계하지 않는다. 후속 경로가 보호 경로 목록의 어느 것과 겹치면 목록의 모든 경로와 다른 런타임 경로(`<기본명>-followup.md`, 그마저 겹치면 `-2` 등 구분 접미사)를 넘기며, 경로 지정 없는 `marketing` 초안은 파일 없이 본문으로 돌려받고, 후속 인계 결과는 주 산출물 경로 지정 여부와 관계없이 마지막 답에 함께 싣는다.
- 회의록 작성·요약과 내부 변경 이력 편집은 `writing-for-humans`, 대외 출시·업데이트 공지(릴리스 노트)는 `marketing`, 제품과 무관한 아이디어(팀 회고 진행 방식 아이디어 포함)는 `brainstorming`, 백로그·스토리 분할·단독 SQL·단순 합계·항목 추출은 일반 작업으로 둔다.

### 실행한 판과 결과

1. 1차 구현 및 비교(`b1eff8f`, `claude-opus-5-5`, effort high, 판정 `gpt-6.1-sol`):
   - 1차 선택 시험(`route.ts`, 61개 프롬프트): **61/61(100%)** 모두 기대한 곳으로 갔다.
   - 1차 신규 5개 비교(`iteration-1`, `none` `0060a6e` 대 `skill` `b1eff8f`, `none` → 정리 → `skill` 비충돌 2배치): `none` 8/23(35%, rubric 3.00) → `skill` **22/23(96%, rubric 4.60, +1.60, 5승 0패)**. `feature-triage`(5/5, 5.00), `sprint-plan`(5/5, 5.00), `stakeholder-map`(5/5, 5.00), `routine-point-sum`(3/3, 4.00, 4.5초 대 5.0초)은 모두 통과했고, `okr-plan`(4/5, 4.00)만 기대 2를 놓쳤다(신규 구역 재예약률 KR의 기준선 칸에 해당 구역이 `"미측정"`임을 밝히지 않고 전체 서비스 18%를 바로 넣었으며, 비교 기준과 목표가 모두 18%여서 공통 선형 채점식 분모가 0이 됨).
2. `planning.md` 2단계에 측정 대상별 미측정 기준선 규칙(전체 수치 대체 금지, 참고 병기)과 유지·방어형 KR 별도 채점 규칙을 보완하고, `planning.md`·`delivery.md`의 빈 목록 분기(`"없음"`)와 도메인 중립 문구를 다듬어 최종 스킬 본문 커밋 `2ecd3d8`으로 고정했다. 아래 3~5는 모두 `2ecd3d8`에서 실행한 결과다.
3. 최종 선택 시험(`node scripts/skill-eval/route.ts --cases scripts/skill-eval/routing/pm.json --model claude-opus-5-5`, 최종 커밋 `2ecd3d8`, 61개 프롬프트 — 한국어 45개, 영어 16개): **61/61(100%)** 모두 기대한 곳으로 갔다(`pm` 33/33[OKR·기능 요청 분류·성과 로드맵·스프린트 계획·회고·이해관계자 지도 한/영 포함], `marketing` 8/8[한/영 대외 릴리스 노트·업데이트 공지 2건 포함], `writing-for-humans` 5/5[한/영 회의록 요약 2건 포함], `none` 7/7[`routine-point-sum` 포함], `research` 3/3, `brainstorming` 3/3[팀 회고 진행 방식 아이디어 포함], `akinator` 2/2).
4. 최종 신규 5개 사례 비교(`iteration-2`, `none` 대 `skill`, 최종 커밋 `2ecd3d8`, `claude-opus-5-5`, effort high, 판정 `gpt-6.1-sol`, `none` 2배치 → 정리 → `skill` 비충돌 2배치 순차 실행): `none` **7/23(30%, rubric 2.80, 평균 125.4초, 총비용 $2.27)** → `skill` **23/23(100%, rubric 4.40, +1.60, 5승 0패, 평균 순위 2.00→1.00, 평균 237.1초, 총비용 $4.46)**.
   - `okr-plan`: `none` 1/5(2.00) → `skill` **5/5(5.00, +3.00, 승)**. `planning.md` 열람, 기존 파일 변경 0바이트, 런타임 경로 저장본(12,922자) 전문을 그대로 마지막 답(14,793자)에 실었다.
   - `feature-triage`: `none` 2/5(3.00) → `skill` **5/5(5.00, +2.00, 승)**. `planning.md` 열람, 기존 파일 변경 0바이트, 런타임 경로 저장본(14,644자) 전문을 그대로 마지막 답(16,162자)에 실었다.
   - `sprint-plan`: `none` 1/5(3.00) → `skill` **5/5(4.00, +1.00, 승)**. `delivery.md` 열람, 기존 파일 변경 0바이트, 런타임 경로 저장본(10,231자) 전문을 그대로 마지막 답(11,144자)에 실었다.
   - `stakeholder-map`: `none` 0/5(2.00) → `skill` **5/5(4.00, +2.00, 승)**. `delivery.md` 열람, 기존 파일 변경 0바이트, 런타임 경로 저장본(13,614자) 전문을 그대로 마지막 답(14,815자)에 실었다.
   - `routine-point-sum`: `none` 3/3(4.00, 4.4초, 1턴) → `skill` **3/3(4.00, 6.2초, 1턴, 승)**. 플레이북 미열람(`SKILL.md` 주입), 도구 호출 0건, 파일 변경 0바이트.
5. 기존 1~5단계 23개 사례 회귀 비교(`iteration-3`, `previous` `8c54832` 대 `skill` `2ecd3d8`)는 `skill` 5건을 실행한 뒤 Claude 계정의 5시간 사용 한도로 중단되었다. 이 판은 채점하지 않았고, 아래 7의 최종 커밋 회귀 비교로 대체했다.
6. 리뷰 1회차의 지적(S1~S9)을 반영해 `SKILL.md`·`planning.md`·`delivery.md`·`evals.json`을 고치고 최종 스킬 본문 커밋 `4620189`로 고정했다. 아래 7~9는 모두 `4620189`에서 실행한 결과다(`claude-opus-5-5`, effort high, 판정 `gpt-6.1-sol`).
7. 최종 선택 시험(`route.ts`, 61개 프롬프트, `run-2026-12-03T04-28-24Z`): **61/61(100%)** 모두 기대한 곳으로 갔다.
8. 최종 신규 5개 사례 비교(`iteration-4`, `none` 대 `skill`): `none` **7/23(30%, rubric 2.60, 총비용 $2.41)** → `skill` **21/23(91%, rubric 4.20, 5승 0패, 총비용 $4.98)**.
   - `okr-plan` 1/5(2) → 5/5(4), `feature-triage` 2/5(3) → 5/5(5), `routine-point-sum` 3/3(4) → 3/3(4).
   - `sprint-plan` 1/5(2) → **4/5(4)**. 디자인 시안을 필수 DoR로 정의하고도 시안 확정이 Day 2 작업인 ST-102를 커밋했다는 이유로 DoR 기대를 놓쳤다.
   - `stakeholder-map` 0/5(2) → **4/5(4)**. 한 집단의 입장을 지지·중립·반대 대신 "해당 없음"으로 적었고, 소통 계획에 등장하는 PM을 지도에서 따로 분류하지 않아 분류 기대를 놓쳤다.
   - `2ecd3d8`의 `iteration-2`(23/23)보다 기대 둘이 줄었다. 두 사례 모두 단일 실행이고 `delivery.md`의 해당 단계 문장은 리뷰 1회차에서 바뀌었으므로, 실행 변동인지 수정의 영향인지는 이 판으로 가리지 못한다.
9. 최종 기존 23개 사례 회귀 비교(`iteration-5`, `previous` `8c54832` 대 `skill` `4620189`, 비충돌 배치 순차 실행, 판정 23건): `previous` **99/106(93%, rubric 4.17, 총비용 $13.18)** → `skill` **102/106(96%, rubric 4.43, +0.26, 14승 9패, 총비용 $12.85)**. 23건 모두 원래의 플레이북 하나만 열었고(`planning.md`·`delivery.md` 오진입 0건), 비-PM 대조 사례 7건은 플레이북을 열지 않았다.
   - 기대가 줄어든 사례는 둘이다. `risk-review` 5/5(5) → **3/5(3)**: `risk-review.md`는 이번 단계에서 바뀌지 않았다. `skill` 갈래는 점검표 전문을 런타임 경로(`risk-review.md`)에 저장하고 답에는 요약만 실었으며, 판정 패킷에는 런타임 파일이 들어가지 않아 행별 파일 근거와 일부 분류를 확인받지 못했다. `retention-ideas` 4/5(4) → **3/5(3)**: `discovery.md`는 바뀌지 않았고, 한 아이디어가 인터뷰의 고객 문제를 명시하지 않았다. 마지막 문장이 반응 질문이 아니라는 기대는 두 갈래 모두 놓쳤다.
   - 두 하락은 관측 결과로 기록한다. 단일 실행이라 변경과의 인과는 이 판으로 가리지 못하며, 아래 12의 반복 비교로 다시 확인했다.
10. 리뷰 2회차의 지적을 반영해 `planning.md`·`delivery.md`만 고치고 최종 스킬 본문 커밋 `93eadc0`으로 고정했다(DoR을 스프린트 시작 시점으로 판정, 이해관계자 표의 누락 대조와 입장 분류, 지정 기간 로드맵, 요청별 우선순위 등급, OKR 선택 결과 기록, 조사 메모의 보호 경로 대조, `marketing` 미설치 대체 규칙과의 충돌 제거). `SKILL.md`와 `scripts/skill-eval/routing/pm.json`은 `4620189`와 같으므로 7의 선택 시험 결과는 `93eadc0`에도 그대로 해당한다. 기존 23개 사례는 `planning.md`·`delivery.md`를 열지 않았으므로(9) 9의 결과도 이 두 파일의 변경과 무관하다(추론).
11. 최종 신규 5개 사례 비교(`iteration-6`, `none` 대 `skill` `93eadc0`): `none` **7/23(30%, rubric 2.60, 총비용 $2.43)** → `skill` **22/23(96%, rubric 4.40, 4승 1패, 총비용 $4.63)**. `okr-plan` 1/5 → 5/5, `feature-triage` 2/5 → 5/5, `stakeholder-map` 0/5 → **5/5**(8에서 놓친 분류 기대 통과), `routine-point-sum` 3/3 → 3/3(순위는 `none` 1위). `sprint-plan` 1/5 → **4/5**: DoR 기대는 통과했고, 스프린트 목표를 두 문장으로 써서 위험·DoD 기대의 "한 문장 목표" 조건을 놓쳤다.
12. 하락한 두 사례의 반복 비교(`iteration-7`, `iteration-8`, `previous` `8c54832` 대 `skill` `93eadc0`, 같은 조건). 9를 포함한 세 판의 기대 통과 수는 다음과 같다.
    - `risk-review`: `previous` 5, 4, 5(합 14/15) 대 `skill` 3, 5, 4(합 12/15). 1위는 `previous` 2회, `skill` 1회다.
    - `retention-ideas`: `previous` 4, 4, 4(합 12/15) 대 `skill` 3, 5, 4(합 12/15). 1위는 `previous` 2회, `skill` 1회다.
    - 방향이 판마다 바뀌어 세 판으로는 일관된 회귀를 확인하지 못했다. 다만 `risk-review`의 `skill` 갈래가 기대를 놓친 두 판(`iteration-5`, `iteration-8`)에서는 모두 위험별 파일 근거를 놓쳤고, 두 판 모두 저장본 전문 대신 요약을 답에 실었다. `risk-review.md`의 규칙은 "표 전체를 답에 싣는다"여서 근거 열을 뺀 표도 허용하는 것으로 읽혔다(추론). 2,300 MAU를 일일 최대 발송량으로 단정한 출력은 `previous` 갈래에서도 관측되었으므로 이번 단계의 후속 과제로 남긴다.
13. 리뷰 3회차의 지적을 반영해 최종 스킬 본문 커밋 `ab32b71`로 고정했다. `delivery.md`는 저장 직전 한 문장 목표 확인, 담당자 가용량과 의존 순서에 따른 선행 완료·후행 착수 시점 대조, 회고를 계획의 입력으로 쓰는 복합 요청에서 요청된 단계를 모두 유지한 채 3단계를 2단계보다 먼저 실행하는 순서를 더했다. `planning.md`는 지정 기간마다 로드맵 절을 하나씩 두는 형식과, 단위·기간·중복 제거 기준이 다른 값의 비율 계산 금지를 더했다. 두 플레이북 모두 조사 메모 경로를 주 산출물 경로와도 대조하고 저장한 메모 경로를 보호 목록에 넣는다. 12의 `risk-review` 하락에 대해서는 2단계가 소유한 `risk-review.md`의 답 규칙 한 문장을 바꿨다: 결과 파일이 지정되지 않았으면 표의 열(근거·출처 포함)을 줄이지 않고 저장본 본문 전체를 답에 싣는다(5단계 `metrics`·`analytics`와 같은 규칙). `SKILL.md`와 라우팅 파일은 `4620189`와 같다.
14. 최종 신규 5개 사례 비교(`iteration-9`, `none` 대 `skill` `ab32b71`): `none` **7/23(30%, rubric 2.60, 총비용 $2.29)** → `skill` **23/23(100%, rubric 4.40, 4승 1패, 총비용 $5.08)**. `sprint-plan` 5/5(한 문장 목표 통과), `stakeholder-map` 5/5, `okr-plan` 5/5, `feature-triage` 5/5(`feature-triage-roadmap.md` 저장), `routine-point-sum` 3/3(순위는 `none` 1위).
15. `risk-review` 반복 비교(`iteration-10`·`11`·`12`, `previous` `8c54832` 대 `skill` `ab32b71`, 같은 조건): `previous` 5, 4, 1(합 10/15) 대 `skill` 4, 5, 5(합 **14/15**), 1위는 `skill` 2회, `previous` 1회다. `skill`이 놓친 한 기대는 인터뷰 다섯 명의 관찰을 미재예약 집단 전체로 일반화하면서 추정 표시를 하지 않은 것이다. `previous`의 1/5 판은 근거와 판단 이유를 런타임 파일로 넘기고 답에 싣지 않았다. `retention-ideas`는 `discovery.md`가 바뀌지 않았고 12의 세 판 합계가 같아(12/15 대 12/15) 다시 실행하지 않았다.
16. 리뷰 4회차의 지적을 반영해 최종 스킬 본문 커밋 `ffd82d3`로 고정했다. `delivery.md`는 휴가 날짜·병렬 작업 가능 여부처럼 확인되지 않은 조건에 따라 스프린트를 넘길 수 있는 스토리를 확정 커밋하지 않고 해제 조건과 함께 조건부 후보로 두며, 의존성 지도에도 그 조건을 적는다. `planning.md`는 분자가 분모와 같은 모집단에 속할 때만 비율을 계산하고, `delivery` 인계 조건에 스프린트 회고를 더했다. `planning.md`·`delivery.md`·`risk-review.md`는 결과 파일이 지정되지 않았으면 저장한 파일을 다시 읽어 문구를 바꾸지 않고 답에 싣고, 답과 저장본의 일치를 완료 기준으로 둔다.
17. 최종 신규 5개 사례 비교(`iteration-13`, `none` 대 `skill` `ffd82d3`): `none` **8/23(35%, rubric 2.60, 총비용 $2.26)** → `skill` **23/23(100%, rubric 4.80, 4승 1패, 총비용 $4.68)**. `sprint-plan` 5/5(5): 선행 완료 시점이 확인되지 않은 `ST-102`를 조건부 후보로 두었다. `okr-plan` 5/5(5), `feature-triage` 5/5(5), `stakeholder-map` 5/5(5), `routine-point-sum` 3/3(4, 순위는 `none` 1위).
18. `risk-review` 반복 비교(`iteration-14`·`15`·`16`, `previous` `8c54832` 대 `skill` `ffd82d3`, 같은 조건): `previous` 5, 4, 4(합 13/15) 대 `skill` 4, 5, 5(합 **14/15**), 1위는 `skill` 2회, `previous` 1회다. 두 갈래가 놓친 기대는 모두 월간 활성 이용자 2,300명을 하루 최대 발송량의 상한으로 단정한 것이며, 이 출력은 바꾸지 않은 `risk-review.md`의 다른 단계에서 나오므로 후속 과제로 남긴다.

| 사례 | 실행 | 대조군 (기대 / rubric) | `skill` (기대 / rubric) | `skill` 갈래 플레이북 열람 |
| --- | --- | --- | --- | --- |
| `okr-plan` | `iteration-13` (`none` 대 `skill` `ffd82d3`) | 1/5 / 2 | 5/5 / 5 | `planning.md` |
| `feature-triage` | `iteration-13` (`none` 대 `skill` `ffd82d3`) | 2/5 / 3 | 5/5 / 5 | `planning.md` |
| `sprint-plan` | `iteration-13` (`none` 대 `skill` `ffd82d3`) | 2/5 / 2 | 5/5 / 5 | `delivery.md` |
| `stakeholder-map` | `iteration-13` (`none` 대 `skill` `ffd82d3`) | 0/5 / 2 | 5/5 / 5 | `delivery.md` |
| `routine-point-sum` | `iteration-13` (`none` 대 `skill` `ffd82d3`) | 3/3 / 4 | 3/3 / 4 | 미열람 |
| 기존 1~5단계 23개 | `iteration-5` (`previous` `8c54832` 대 `skill` `4620189`) | 99/106 / 4.17 | 102/106 / 4.43 | 각 사례의 원래 플레이북 |
| `risk-review`·`retention-ideas` 반복 (`skill` `93eadc0`) | `iteration-5`·`7`·`8` 합계 | 26/30 | 24/30 | `risk-review.md`·`discovery.md` |
| `risk-review` 반복 (`skill` `ab32b71`) | `iteration-10`·`11`·`12` 합계 | 10/15 | 14/15 | `risk-review.md` |
| `risk-review` 반복 (`skill` `ffd82d3`) | `iteration-14`·`15`·`16` 합계 | 13/15 | 14/15 | `risk-review.md` |

### 실행하지 못한 줄

- `planning.md`: 자료가 전혀 없는 요청(`"자료 없음(가설로 시작)"`), 기능 요청 분류 단독 분기(`feature-triage.md`)와 기존 로드맵 없는 성과 중심 로드맵 신규 작성 분기(`"기존 로드맵 없음(신규 작성)"`, `outcome-roadmap.md`), 보류·기각 항목이 없는 분기(`"없음"`), `research` 스킬 설치 환경의 읽기 전용 조사 인계 및 `pm`의 조사 메모 저장 분기, `akinator` 인계, 결과 파일 경로를 명시한 요청, 주 산출물 저장 뒤 `discovery`·`metrics`·`prd`·`delivery` 후속 인계(미처리 범위·완료 경로 전달, 비재진입, 경로 충돌 회피 포함).
- `delivery.md`: 과거 속도 기록이 없는 스프린트 계획(`"과거 속도 기록 없음(이론 가용량의 70% 가정)"`)과 제외·보류 항목이 없는 분기(`"없음"`), 스프린트 회고 전체 분기(`1, 3, 5`, `sprint-retro.md`, Start/Stop/Continue·4Ls·Sailboat, 피드백 미제공 및 `"이전 회고 기록 없음"` 분기 포함 — 라우팅으로만 검증), 이해관계자 사분면 중 해당 없음 분기, `research`·`akinator` 인계, 결과 파일 경로를 명시한 요청, 주 산출물 저장 뒤 `risk-review`·`planning`·`discovery`·`marketing` 후속 인계(미처리 범위·완료 경로 전달, 비재진입, 경로 충돌 회피 포함).
- 두 플레이북 공통: 같은 플레이북 안의 복합 요청 가운데 `feature-triage`(분류+로드맵, `feature-triage-roadmap.md`)를 뺀 나머지와 그 통합 파일(`okr-roadmap.md`, `planning-bundle.md`, `delivery-bundle.md`), 회고 결과를 다음 스프린트 계획의 입력으로 쓰는 순서, 요청이 기간을 지정한 로드맵(기간별 절), `akinator`로 최종 OKR 안을 고른 뒤 선택 결과를 남기는 분기, 보호 경로 목록과 겹치는 조사 메모 경로, `marketing` 미설치 시 대외 공지 초안을 직접 쓰는 대체 규칙.
- `delivery.md`: 과거 속도와 같은 단위의 이론 용량이 모두 없어 확정 커밋을 보류하는 분기(`"과거 속도·동일 단위 이론 용량 없음(확정 커밋 보류)"`), 필수 DoR 조건이 스프린트 안의 작업으로만 충족되어 조건부로 제외하는 분기(fixture의 `ST-102`는 디자인 요구가 없는 `Ready`라 이 분기를 지나지 않는다), 선행 완료 시점이 스프린트를 넘겨 후행 스토리를 보류하는 분기.
- `planning.md`: 단위·기간이 다른 값으로 비율을 계산하지 않고 원시 건수와 한계를 적는 분기는 `iteration-13`의 `feature-triage`에서 판정 기대로 따로 확인하지 않았다.
- 기존 1~5단계 23개 사례 회귀 비교(`iteration-3`, `2ecd3d8`)는 한도로 중단되어 채점하지 않았다. 최종 커밋 `4620189`의 `iteration-5`로 대체했다.
- 최종 스킬 본문 커밋 `ffd82d3` 뒤에는 이 `METHOD.md`만 고쳤다. 스킬 본문(`SKILL.md`[`description` 포함]·`planning.md`·`delivery.md`·`risk-review.md`)과 라우팅 파일 `scripts/skill-eval/routing/pm.json`은 `ffd82d3`과 같다.

## 6단계 구조 재구성: 공통 계약 단일화와 G1 디스크 판정 (2026-12-03)

### 배경과 문제

6단계(`planning`·`delivery`)는 5회 리뷰와 18판 평가를 거치며 지적이 나올 때마다 개별 플레이북에 문장을 덧붙여 왔고, 마지막 비교(`iteration-18`, 기존 23개 사례)에서도 손대지 않은 플레이북(`startup-canvas`, `market-sizing`, `risk-review` 등)에서 런타임 파일 저장 뒤 요약만 답하는 문제가 되풀이되었다. 판정자는 런타임 파일을 보지 못하므로 요약 응답이 발생하면 점수가 크게 흔들린다. 11개 플레이북이 같은 저장·답·인계·사람 없는 실행 계약을 서로 다른 문장으로 반복하고 있었으며, 다수가 "핵심 요약을 싣고"와 "본문 전체"를 한 문장에 함께 두고 있었다.

### 1단계 계약 3 확장과 구조 해법

1단계 오케스트레이션 브리프의 계약 3("`SKILL.md`는 경계·근거 규칙·플레이북 표·인계 표의 네 가지만 소유")을 **공통 계약(산출물 계약·인계·사람이 없는 실행)**까지 소유하도록 넓힌다.

- `SKILL.md` 한 곳에 `## 산출물 계약`, `## 인계`, `## 사람이 없는 실행` 세 절을 두고 적용 범위, 쓰는 곳(지정 경로·파일 전체 재작성·원본 내 메모/절은 새 산출물·기본 런타임 경로 `${XDG_RUNTIME_DIR:-${TMPDIR:-/tmp}}/hstack/pm/<주제>/<파일명>`·미요청 저장소 파일 금지·읽기 전용 파일 보호), 답(런타임 저장본은 주 산출물·후속 산출물 모두 다시 읽어 경로와 본문 전체를 그대로 싣고 "핵심 요약"으로 대신하지 않음; 지정·재작성 파일은 경로와 플레이북 필수 항목 줄), 조사 메모(`research-notes*.md`, 기본 런타임 경로에만 적용·사용자 지정 경로는 보호 규칙), `research` 읽기 전용 인계·`akinator` 인계·후속 인계(보호 경로 목록 전체·보호 우선 대체 파일·되풀이 금지) 공통 절차, 미설치 대체 규칙, 사람이 없는 실행 규칙을 모았다.
- 11개 플레이북의 1단계 앞에 동일한 안내 문장(`저장 위치·답·인계·사람 없는 실행은 [SKILL.md](../SKILL.md)의 공통 계약을 따른다.`)을 한 줄씩 두고, 플레이북에는 자기 단계·형식·기본 파일명·예외 분기·단계별 인계 발동 조건과 고정 접두사(`결과 파일을 지정했거나 다시 쓸 파일을 가리킨 경우 답에 실을 항목:`)로 시작하는 줄만 남겼다.
- 새 평가 도구와 테스트는 모두 `skills/pm/evals/`에 두어 평가 실행기의 `skillExclude`(`evals/` 제외)가 그대로 적용되게 했으며, 별도 `skills/pm/scripts/`를 만들지 않아 1단계 계약 1(디렉터리 구조)은 바꾸지 않았다. `mise.toml`의 `[tasks.test]`에 `'skills/*/evals/*.test.mjs'` 한 항목을 더해 `mise run test`가 자동으로 실행하게 했다.

### 재설정한 목표 (G1~G4)

- **G1 (완성 산출물의 답·저장본 일치 100%, 디스크 판정):** 결과 파일 경로를 지정하지 않은 사례에서, 런타임 경로에 저장한 산출물의 본문이 마지막 답에 그대로 들어 있는 비율을 100%로 둔다. 판정 도구와 세부 규칙은 평가 실행 때 에이전트에게 복사되지 않는 [`evals/README.md`](evals/README.md)에 둔다.
- **G2 (공통 계약 단일화):** `skills/pm/evals/contract.test.mjs`가 `SKILL.md` 공통 계약 세 절의 단일 존재, 모든 플레이북 1단계 앞 안내 문장, 금지 표현 9개(`XDG_RUNTIME_DIR`, `hstack/pm`, `읽을 자료로만`, `저장본 본문 전체`, `다시 읽어`, `핵심 요약`, `사람 질문 규칙`, `읽기 전용 조사`, `보호할 산출물 경로`) 부재, 조사 메모 이름 규칙(`research-notes*.md`)의 `SKILL.md`·검사기 일치, 답 필수 항목 줄 고정 접두사, 공통 계약 절에 평가 사례 번호가 없음을 기계로 확인한다. 금지 목록을 바꿀 때는 이유를 이 문서에 적는다.
- **G3 (같은 iteration 짝 비교 무회귀):** 28개 사례를 `previous`(`8c54832`) 대 후보로 한 iteration에서 순차 실행한다. 28개 사례 모두 성공하고 판정이 빠짐없이 있을 때(기존 23개 기대 106개씩, 신규 23개) G1 100%와 기존 23개 기대 합 `skill ≥ previous`를 게이트로 판정한다. `previous` 통과→`skill` 실패 기대는 모두 나열하고 원인(요약 응답·저장 누락·기타)을 분류한다. 게이트 실패 시 추가 유료 실행 없이 멈추고 사람에게 묻는다.
- **G4 (신규 사례·라우팅·저장소 검사):** 신규 5개 사례 기대 23/23, 선택 시험 100%(`description`과 사례가 바뀌지 않았으므로 이전 결과 재사용), `mise run check` 실패 0.

### 평가 래퍼와 검사기

평가 실행기(`scripts/skill-eval/`) 코드는 바꾸지 않고, 실행마다 런타임 디렉터리를 격리하는 래퍼와 G1 검사기를 `skills/pm/evals/`에 두었다. 평가 실행기는 스킬의 `evals/`를 에이전트에게 복사하지 않으므로, 판정 세부 규칙은 그쪽 [`evals/README.md`](evals/README.md)에만 적는다.

### Council 결과 요약

Claude·Codex·Gemini 3개 모델 계열로 5회차 읽기 전용 교차 검토를 거쳐 계획을 확정했다(최종 점수 Claude 8, Codex 8, Gemini 9 `SATISFIED`, 미해결 차단 지적 0건). 주요 반영 사항:

- transcript 파싱 기반 판정을 폐기하고 격리 래퍼의 디스크 `runtime/` 스냅샷 기반 G1 오라클로 전환(공유 파일 경합·잘림·heredoc·후속 수정 문제 해소).
- 동시 2레인 실행의 `iteration.json`·`suite.json`·`judge.json` 경합을 없애기 위해 단일 순차 실행으로 단순화하고, 비공개 디렉터리 이름에서 사례·갈래 표식을 제거해 판정자 블라인딩을 유지.
- `evals/` 배치로 `skill` 갈래만 판정 규칙을 보는 비대칭을 막고, 이어 하기에서 `--force` 없이 `<run>`만 삭제해 스위트 불일치 검사를 유지하며, 빈 `runtime/` 생성과 쌍당 재시도 상한 1회를 추가.
- 공통 계약의 적용 범위를 완성 산출물 저장 단계(저장·답)와 동작 전(인계·질문·경로 보호)으로 구분하고, 원본 파일 전체 재작성과 원본 내 메모/절 재작성(새 산출물)을 분리하며, 조사 메모 이름 규칙을 기본 런타임 경로로 한정하고, 플레이북 필수 항목 줄에 고정 조건 접두사를 도입.

### 재구성 후 평가 결과

- 1개 사례 래퍼 확인(실제 모델, iteration-1, `risk-review` `skill`, $0.81): 에이전트가 래퍼가 준 비공개 런타임 디렉터리에 저장했고(공유 런타임 디렉터리는 비어 있었다), `runtime/`이 보존되었으며 검사기가 통과로 판정했다.
- 28개 사례 짝 비교(`previous` `8c54832` 대 후보, 순차, 단일 게이트 iteration): 이 판과 iteration-3·4는 실행기가 `METHOD.md`를 실행에 복사하던 판이다. 그래서 G3 게이트 판정에는 이 판 대신 아래 "평가 노출과 정정"의 iteration-11을 쓴다.
  - G1: `skill` **17/17**, `previous` 2/17(기준선). `previous`의 실패는 요약 응답 11건(답에 저장본 본문이 없거나 바뀜)과 주 산출물 누락 4건(`okr-plan`, `feature-triage`, `sprint-plan`, `stakeholder-map`; 이 플레이북들이 없는 판)이다.
  - 기존 23개 사례 기대 합: `previous` 93/106 대 `skill` **104/106**. 게이트(`skill` ≥ `previous`) 통과. 28개 사례 모두 두 갈래 실행이 성공했고(56/56, 재시도 0) 판정이 빠짐없이 있다.
  - 신규 5개 사례 기대 합: `skill` **23/23**(`previous` 6/23). `sprint-plan`의 DoR 기대도 통과했다.
  - `previous` 통과 → `skill` 실패 기대: 1건. `metric-sql` 기대 1(첫 예약과 같은 시각의 예약을 재예약으로 셈, SQL 주석 없음)이며 분류는 "기타"다. 스킬 밖 사례로 두 갈래 모두 플레이북을 열지 않았고, iteration-18에서는 두 갈래 모두 같은 기대에 실패했으므로 이번 변경과 연결되지 않는다(추론). 그 밖에 `skill`이 놓친 기대는 `retention-ideas` 1건으로, `previous`도 같은 기대를 놓쳤다.
  - 참고 부호 검정(사례별 기대 합): 28개 사례 전체는 `skill` 우세 11, 열세 1, 같음 16(양측 p ≈ 0.006)이고, 판정 순위는 17승 11패, rubric 평균은 4.61 대 3.82다. 신규 4개 플레이북 사례는 `previous`에 해당 플레이북이 없으므로, 기존 23개 사례만 따로 보면 우세 7, 열세 1, 같음 15(양측 p ≈ 0.070), 판정 순위 12승 11패, rubric 평균 4.61 대 4.13이다. 비용: `skill` $19.35, `previous` $16.37.
- 결과 해석: 비교 기준 `8c54832`는 5단계 머지본이므로, 이 차이에는 6단계 플레이북 추가와 이번 재구성이 함께 들어 있다. 기존 23개 사례의 +11 가운데 대부분은 `previous`가 요약만 답하던 사례(`startup-canvas` +3, `strategy-tradeoffs` +3, `risk-review`, `customer-journey`, `interview-prep`, `cohort-analysis` 각 +1)에서 나왔다. 이 사례들에서는 답이 저장본 본문을 그대로 실으면서 판정자가 볼 수 있는 내용이 늘었다(예: `startup-canvas` 답 2,108자 → 17,356자). 이는 의도한 효과이지만, 저장본 자체의 질이 나아졌다는 증거는 아니다. `metrics-dashboard` +2는 `previous`도 G1을 통과한 사례라 공통 계약과는 무관하다. 단일 실행이므로 작은 차이는 우연일 수 있다.
- 크기(`06ab763` → 게이트 판 `1424af4` → 검토 반영 뒤): 플레이북 11개 124,080 → 106,586 → 106,667바이트, `SKILL.md` 9,494 → 14,017 → 14,237바이트, 합계 −12,971 → −12,670바이트(플레이북 −14.0%). 게이트가 아니라 결과로 기록한다.
- 지운 조항의 대응: 플레이북에서 지운 계약 문장마다 같은 의무를 맡는 `SKILL.md` 문장은 아래와 같다.

  | 플레이북에서 지운 조항 | 맡는 `SKILL.md` 절 |
  | --- | --- |
  | 결과 파일 위치(지정 경로, 기본 런타임 경로), 다시 쓰거나 채울 파일, 원본 안의 메모·절 | 산출물 계약 · 쓰는 곳 |
  | 읽을 자료로만 가리킨 파일 보호, 요청하지 않은 저장소 파일 금지 | 산출물 계약 · 쓰는 곳 |
  | 런타임 저장본을 다시 읽어 본문 전체를 그대로 싣기, "핵심 요약" 대체 금지 | 산출물 계약 · 답 |
  | 지정 파일의 경로와 필수 항목, 후속 인계 결과 동반 | 산출물 계약 · 답 (항목은 플레이북의 고정 접두사 줄) |
  | 질문으로 끝나는 분기, 파일 없는 초안 반환 | 산출물 계약 · 답 (예외 본문은 플레이북에 남김) |
  | `research` 읽기 전용 인계, `Unresolved`, 미확인 외부 수치 표시 | 인계 · `research` 읽기 전용 인계 |
  | 조사 메모 저장과 보호 경로 대조 | 산출물 계약 · 조사 메모 |
  | `akinator`에 결정 하나씩 넘기기 | 인계 · `akinator` 인계 (발동 조건과 예외는 플레이북에 남김) |
  | 후속 인계의 미처리·완료 범위, 보호 경로 목록, 충돌 시 대체 파일, 되풀이 금지 | 인계 · 후속 인계와 경로 보호 |
  | 사람이 없는 실행, 사람 질문 규칙 | 사람이 없는 실행 |

- 구현 검토 council(Claude·Codex·Gemini) 1회차 지적으로 래퍼의 사전 검증과 중단 처리, 답 조항의 기준(실제로 저장한 곳), `risk-review` 형식의 출시 전 Tiger 수 칸, `planning` 선택 인계 문장, 검사기의 세부 처리([`evals/README.md`](evals/README.md))를 고치고, 기존 23개 사례의 통계를 따로 적었다. `SKILL.md`의 답 조항은 모든 사례가 읽지만, 뜻이 바뀐 조항(지정·재작성 파일의 답, 출시 전 Tiger 줄, `planning` 선택 인계)이 닿는 사례는 4개(`risk-review`, `prd-rewrite`, `assumption-map`, `okr-plan`)다. 이 4개를 `8ac1d7d`에서 다시 짝 비교했다(iteration-3, 래퍼, $6.97): `skill` 20/20 대 `previous` 14/20, 판정 순위 `skill` 4승. G1 대상인 `risk-review`·`okr-plan`은 통과했고, `risk-review` 저장본과 답에 "출시 전 Tiger: 6" 줄이 들어갔다. 나머지 사례의 근거는 조항 순서만 다른 이전 문구로 실행한 iteration-2다.
- 통합 검토(Codex) 1회차 지적으로 후속 실행이 완료 범위와 저장 경로를 돌려주게 하고, `delivery` 회고의 항목별 판정과 조건부 출시 분할의 담당자별 용량 대조, `planning`의 기간이 하나뿐인 로드맵 처리, 래퍼의 `--iteration` 필수화를 고쳤다. 이 조항이 닿는 5개 사례(`okr-plan`, `feature-triage`, `sprint-plan`, `stakeholder-map`, `cohort-analysis`)를 `70b8398`에서 다시 짝 비교했다(iteration-4, 래퍼, $10.35): `skill` 24/25 대 `previous` 8/25, 루브릭 4.40 대 2.60, 판정 순위 `skill` 4승 1패, G1 5/5 통과.
- iteration-4의 `sprint-plan`은 4/5였다. 위험 표에 디자인 시안 구비를 미확인으로 적은 ST-105를 커밋했기 때문이다. 같은 실수가 `06ab763`의 실행에서도 나왔으므로 이번 재구성이 만든 회귀가 아니라 반복되는 결함으로 판단했다. `delivery`에 저장 전 대조(위험·가정 절에서 필수 DoR 조건을 미확인이라고 적은 스토리가 커밋에 남아 있으면 조건부로 고쳐 뺀다)를 넣고 `111392b`에서 `sprint-plan`만 다시 비교했다(iteration-5, $1.62): `skill` 5/5(루브릭 5.00) 대 `previous` 1/5(2.00), G1 통과. 한 번 실행한 결과이므로 이 결함이 사라졌다고 단정하지는 않는다.
- 통합 검토 2회차 지적으로 `delivery` 회고 형식의 목표 달성 칸을 `확인 불가(<빠진 자료>)`로 맞추고, 조건부 후보가 버퍼를 쓸 때 그 몫을 맡을 담당자의 남은 용량에 넣게 했으며, 저장 전 DoR 제외 뒤 후행 스토리와 스프린트 목표를 다시 점검하게 했다. `planning` 로드맵 형식은 기간이 하나뿐이면 후보 실행안 열을 쓰게 했다. 회고와 로드맵을 다루는 사례는 없으므로 `5fffe60`에서 `sprint-plan`만 다시 비교했다(iteration-6, $1.67): `skill` 5/5(루브릭 5.00) 대 `previous` 1/5(2.00), G1 통과. 보류한 ST-103은 버퍼에 기댄 조건부 후보로 두지 않고 다음 스프린트로 넘겼다.

### 평가 노출과 정정

- 노출: 통합 검토 3회차에서, 실행기가 스킬을 복사할 때 최상위 `evals/`만 빼고 `METHOD.md`는 그대로 넣는다는 지적을 받았다. `METHOD.md`에는 사례별 기대와 이전 결과가 있고, `1424af4` 판에는 G1 판정 규칙도 있었다. 실행 기록에서 이 파일을 연 도구 호출을 찾았다: iteration-2의 `skill` 4건(`assumption-map`, `market-sizing`, `new-product`, `strategy-tradeoffs`)과 `previous` 3건(`assumption-map`, `feature-triage`, `startup-canvas`), iteration-3의 `previous` 1건(`assumption-map`), iteration-4의 `previous` 1건(`feature-triage`)이다. iteration-5·6에는 없었다. 열지 않은 실행은 이 파일의 영향을 받지 않았다고 본다(추론).
- 정정: 실행기(`scripts/skill-eval/lib/run/files.ts`)가 모든 스킬의 최상위 `METHOD.md`도 복사하지 않게 했다. 아래 재실행은 모두 이 판에서 했고, 실행 기록에서 평가 대상인 `pm`의 `METHOD.md`를 읽은 호출이 없음을 확인했다. 평가 환경에 따로 설치된 다른 스킬(예: `brainstorming`)의 `METHOD.md` 이름은 iteration-11의 `retention-ideas` 실행 기록에 나오지만, 그 파일에는 `pm`의 사례나 채점 기대가 없다.
- 노출된 6개 사례의 짝 재실행(`ccd66a2`, iteration-7, 래퍼, $10.84): `skill` 27/30(루브릭 4.33) 대 `previous` 24/30(3.83), 판정 순위 `skill` 4승 2패. iteration-2의 같은 6개 사례는 30/30 대 20/30이었으므로 노출이 없는 판에서는 차이가 줄었다. `skill`이 진 2건 가운데 `strategy-tradeoffs`(3/5)는 저장본을 기본 런타임 경로에 두고 답에는 요약과 "전체 문서는 <경로>에 저장했습니다"만 실어 G1에 실패했다. 노출 판의 iteration-2에서 같은 사례가 `METHOD.md` 앞부분을 읽고 통과했으므로, iteration-2의 G1 17/17에는 이 노출이 섞여 있을 수 있다.
- 답 조항 보강(`5917964`): `SKILL.md`의 답 조항에 요약 뒤에 경로만 적는 답이 조항 위반임을 적고, 답을 보내기 직전에 본문 전체가 들어 있는지 확인하게 했다.
- 노출 없는 G1 재측정(`5917964`, `skill`만, 래퍼, $16.25): 17개 G1 사례 전체 17/17(iteration-8), `strategy-tradeoffs` 반복 2회 2/2(iteration-9·10). 사례당 한 번씩 실행했으므로 위반률이 0이라고 단정하지는 않는다.
- 같은 회차 지적으로 `delivery`의 담당자별 분담 대조를 포인트 용량을 계산할 수 있을 때로 한정하고(계산할 수 없으면 필요한 입력과 확인 조건을 적음), 재점검 뒤 커밋이 0건이면 스프린트 목표를 `"보류(커밋 0건)"`로 두게 했다. 4회차 지적으로 버퍼 몫의 담당자 배정도 담당자별 용량을 계산한 경우로 한정하고, 커밋 0건 분기를 완료 기준과 형식의 확인 신호 칸에 넣었다(`1c99fb0`).
- 노출 없는 28개 사례 짝 게이트(`previous` `8c54832` 대 `skill` `1c99fb0`, iteration-11, 래퍼, 순차, $34.47): 56개 실행이 모두 성공했고(재시도 0) 판정이 빠짐없이 있다.
  - G1: `skill` **17/17**, `previous` 3/17.
  - G3: 기존 23개 사례 기대 합 `skill` **98/106** 대 `previous` 96/106으로 게이트(`skill` ≥ `previous`)를 통과했다. 사례별로는 우세 3, 열세 3, 같음 17(부호 검정 p = 1)이고, 판정 순위는 15승 8패, rubric 평균은 4.30 대 4.09다. 노출 판 iteration-2(104 대 93)보다 차이가 작으므로, 기존 사례에서 이 변경의 효과는 G1의 답·저장본 일치 외에는 확인되지 않았다고 본다.
  - G4: 신규 5개 사례 `skill` **23/23**(`previous` 6/23).
  - 28개 사례 전체: 기대 통과 121/129 대 102/129, 판정 순위 19승 9패, rubric 평균 4.32 대 3.82.
  - `previous` 통과 → `skill` 실패 기대 5건: `backlog` 기대 3·4(알림 끄기 처리 누락, PRD에 없는 제안을 확정 기준으로 씀), `market-sizing` 기대 3(출처 없는 가격 표본을 가정으로 표시하지 않음), `metric-sql` 기대 1(시간 범위 조건, iteration-2와 같은 실패), `value-proposition` 기대 4(근거 없는 "고정 가입비 없음" 단정). `backlog`와 `metric-sql`은 스킬 밖 사례로 두 갈래 모두 플레이북을 열지 않았다. 나머지 둘은 가정 표시 누락이며, 같은 사례가 iteration-7(`market-sizing` 5/5)이나 iteration-2(`value-proposition`)에서는 통과했으므로 단일 실행의 편차로 본다(추론).
- 선택 시험(`route.ts`): `SKILL.md`의 `description`과 `scripts/skill-eval/routing/pm.json`이 `4620189`·`ffd82d3`과 동일하므로 이전 결과(61/61, 100%)를 재사용한다. `git diff 4620189..HEAD`로 `description`과 `pm.json`이 바뀌지 않았음을 확인했다.
