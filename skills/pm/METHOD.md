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

`playbooks/<이름>.md`를 쓰고 `SKILL.md`의 플레이북 표에 행 하나를 더한다. 인계할 스킬이 새로 생기면 인계 표에 행을 더한다. 플레이북의 사례는 `evals/evals.json`에 더하고, fixture는 `evals/fixtures/repo/`를 함께 쓴다.

## 실행에서 고친 것 (2026-12-02)

| 관찰 | 고친 것 |
| --- | --- |
| 파일을 가리키지 않은 요청에서 가정 지도가 런타임 디렉터리에만 있어서, 답에는 범주와 조치가 보이지 않았다 | 그런 요청이면 표도 답에 싣는다 |
| 기능을 빠짐없이 다루는 일은 스킬 없이 했는데, 스킬이 있을 때는 PRD에 쏠려 사장님 화면을 빠뜨렸다 | 제품 전체가 대상이면 기능과 사업 방식마다 가정을 찾는다는 줄과 완료 기준을 되살렸다 |
| 다시 실행했을 때 답에 XYZ 가설 문장이 빠지고 파일에만 남았다 | 처음 할 실험을 답에 실을 때 신제품이면 그 가설 문장도 싣는다. 미실행 |

## 실행하지 못한 부분

실행기는 한 턴만 실행하고 갈래의 스킬만 설치한다. `pm` 갈래에는 `brainstorming`, `akinator`, `prototype`이 없으므로, 인계는 각 스킬의 `handoff` 사례가 따로 본다. 사람이 방향을 고른 뒤의 가정 찾기(3단계 이후)는 사례가 없다.
