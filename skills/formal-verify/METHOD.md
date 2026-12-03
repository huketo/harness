# Method

이 파일은 스킬을 고치는 쪽만 읽는다.

## 근거

1. **드리프트 유지보수 절차 누락 (`skills/formal-verify/SKILL.md` @ `8c54832`)**: 2026-11-18 최초 편입(`b359eede`)에서 `pstack`의 `create-formal-verification-skill`과 `maintain-formal-verification-skill`을 60줄로 합치면서 코드 변경 뒤 드리프트 동기화 절차가 4줄 요약으로 축소되었다. 낡은 설명에서의 거짓 통과(stale pass) 구분, 4상태 판정(`in sync` / `updated` / `bug` / `blocked`), 동기화 커밋 기준 diff 4분류, 결과에 맞추지 않고 코드에서 먼저 갱신하는 규칙, 갱신 후 깨뜨린 변형 재확인 및 반례 실제 코드 재현 단계가 빠져 있었다.
2. **도구 범위·로컬 스킬 계약·발견성 누락 (`skills/formal-verify/SKILL.md` @ `8c54832`, `docs/guides/usage.md:66`)**: Rust 코드 검증기(`Kani`, `proptest`, `Verus`)와 기존 퍼즈·라운드트립·동치 단언을 명세로 승격하는 경로, 신뢰 기반(trusted base) 명시, `.agents/skills/formal-<영역>/SKILL.md`의 필수 칸, `AGENTS.md`의 `Rules and enforcement` 표 연동이 빠져 있었고, `disable-model-invocation: true` 때문에 에이전트가 정형 검증이나 드리프트 점검 요청에서 이 스킬을 자율 발견하지 못했다.

## 고른 단: 3. 알려진 방법론 + 4. 다른 팀의 사례

- **pstack 정형 검증 생성·유지보수 절차** (`cursor/plugins`, MIT, <https://github.com/cursor/plugins/tree/main/pstack>, `create-formal-verification-skill`, `maintain-formal-verification-skill`, 기준 커밋 `93b916d4a1e806507e22f4716b352fa91f2b227e` 및 `main`): 질문 기반 도구 선택, 실패 증명(broken-variant check), 프로젝트 로컬 검증 스킬 생성, 4상태 판정(`in sync`/`updated`/`bug`/`blocked`)과 동기화 커밋 기반 드리프트 유지보수 루프.
- **Anthropic Frontier Red Team & Theorem 정형 검증 연구** (*"LLMs are making formal software verification feasible at a much larger scale"*, 2026-10-22, <https://www.anthropic.com/research/formal-verification>): 기존 퍼즈 진입점·라운드트립·멱등성·참조 동치 테스트를 정형 명세의 출발점으로 삼는 접근("Turning tests into proofs"), 신뢰 기반(trusted base)과 모델·한계 밖 누락 영역에 대한 정직한 보고("Formally verified != bug-free"), 보상 해킹(속성 약화·임의 제품 코드 수정) 금지, 공통 환경 모델·제너레이터 재사용.
- **이 저장소의 기존 체계**: `AGENTS.md`의 `Rules and enforcement` 표(`correct`·`repo-init` 소유), `.agents/skills/formal-<영역>/` + `.claude/skills/formal-<영역>` 상대 심링크(`verify-init`·`full-send`의 `verify-` 접두사와 분리).

## 에이전트에 맞춰 바꾼 것

| 원래 | 바꾼 것 | 이유 |
| --- | --- | --- |
| 생성(`create-*`)과 유지보수(`maintain-*`) 두 스킬 분리 | `formal-verify` 하나로 두고 유지보수(`references/maintain.md`)와 로컬 스킬 틀(`references/local-skill-template.md`)을 분기 뒤로 분리 | 항상 로드되는 설명 1개로 컨텍스트 비용을 줄이고, 분기별 절차는 필요한 경우에만 읽게 한다 |
| `pstack`의 `/statechart` 의존 | 의존 제거. 반례를 코드 용어의 짧은 단계 나열로 보고 | 별도 도구·버전 결합 없이 사람과 에이전트가 도구 없이 결과를 읽을 수 있게 한다 |
| 사람이 기억해 동기화 시점을 판단 | `.agents/skills/formal-<영역>/SKILL.md`에 덮는 파일·함수와 마지막 동기화 커밋 SHA를 필수 칸으로 고정 | 세션이 바뀌면 에이전트는 기억이 없으므로 파일에 상태를 남긴다 |
| "확인했다"로 넘어갈 수 있는 검증 | 깨뜨린 변형(가드 1줄 제거·순서 변경) 실패 출력과 복원 후 출력을 완료 기준으로 고정 | 실패를 본 적 없는 검증과 갱신 뒤 무력화된 검증을 막는다 |
| 사용자 호출 전용(`disable-model-invocation: true`) | 모델 호출 허용(인간 `/formal-verify` 호출 포함) + 이웃 스킬(`tdd`, `correct`, `codebase-design`, `review-loop`) 경계 명시 | 오케스트레이터와 작업 에이전트가 정형 검증·드리프트 점검 요청에서 스스로 발견하게 하되, 일상 수정에는 발동하지 않게 좁힌다 |

## 더 높은 단이 통하지 않은 이유

- **검사(구조·타입·린트)**: 어떤 불변식이 가장 위험한지 고르고, 질문에 맞는 검증 도구를 택하며, 코드 변경 뒤 드리프트와 실제 버그를 가르는 일은 정적 검사로 대체할 수 없다.
- **도구**: TLA+/TLC, Kani, `proptest`, `fast-check`, Hypothesis, Verus, Lean 4 같은 도구는 이미 존재한다. 이 스킬은 도구 문법을 설명하지 않고, 언제 어떤 도구를 고르고 코드 충실성·실패 증명·드리프트 동기화를 어떻게 지킬지만 다룬다.

## 실행하지 못한 부분

- 외부 도구 설치가 필요한 TLC/Kani/Verus 실제 바이너리 실행은 파일 복사만 지원하는 `skill-eval` 실행기 환경에서 오프라인 재현이 제한되므로, 사례는 Node로 바로 실행 가능한 상태 공간 탐색기와 생성 입력 속성 검사, 그리고 로컬 스킬·규칙 표 생성으로 구성했다. 실제 도구(TLA+/TLC, Kani, `proptest`, `fast-check`) 선택·적용 판단은 프롬프트와 산출물로 검증한다.
- 이 파일에는 사례의 이름, 기대값, 실행 출력을 적지 않는다. 스킬을 쓰는 에이전트가 이 파일을 열 수 있다.
