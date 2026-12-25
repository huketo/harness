# 상세 사용법

[문서 색인](../index.md) · [English overview](../../README.md) · [한국어 개요](../../README.ko.md)

이 문서는 명령의 세션·공용 상태 경계와 호스트에서 확인한 제약을 설명합니다. 명령은 저장소 루트에서 실행합니다. 설치 조건은 [설치 안내](installation.md)를 먼저 확인합니다. 모델 가용성과 공급자 동작은 설치 버전에 따라 달라집니다.

## T3 Code에서 쓰기

에이전트는 [T3 Code](https://github.com/pingdotgg/t3code) 스레드로 실행하며, 제공자는 Claude Code, Codex CLI, Antigravity(agy)입니다. 사람에게 묻거나 승인을 받거나 무인 실행을 처리할 때는 [사람 개입 규칙](../agents/hitl.md)을 따릅니다.

### 스킬과 지침이 로드되는 경로

`mise run install`과 `--skills-only`는 `skills/*/SKILL.md`가 있는 모든 디렉터리를 `~/.agents/skills`와 Claude Code 설정 디렉터리(`CLAUDE_CONFIG_DIR`, 기본값 `~/.claude`)의 `skills`에 연결합니다. 따라서 `t3-orchestrate`, `t3-terminal`, `review-loop`, `council`과 MR 수명주기 스킬도 별도 설정 없이 함께 연결됩니다.

| 제공자 | 스킬 | 사용자 지침 | 저장소 지침 |
| --- | --- | --- | --- |
| Claude Code (`claudeAgent`) | `~/.claude/skills` | `~/.claude/CLAUDE.md` | `CLAUDE.md` → `AGENTS.md` |
| Codex CLI (`codex`) | `~/.agents/skills` | `~/.codex/AGENTS.md` | `AGENTS.md` |
| Antigravity (`antigravity`) | T3 전용 설정 디렉터리의 `skills` 링크 → `~/.gemini/config/skills` | 로드되지 않음 | 로드되지 않음 |

T3는 agy CLI가 아니라 별도 ACP 서버를 T3 전용 설정 디렉터리에서 실행합니다. 그래서 호스트 agy 설정의 `rules`(한국어 작성 지침), 플러그인, 훅, `permissions.deny`가 T3의 Antigravity 세션에는 적용되지 않으며, Antigravity 자식에게는 필요한 규칙을 브리프에 직접 적습니다. 확인 경위는 [FACTS 6절](../FACTS.md#6-t3-code와-에이전트-설정-표면-2026-10-26)에 있습니다. Antigravity에 무인 Full access 작업을 맡길 때는 이 차이를 전제로 작업 범위를 프롬프트와 가드로 제한합니다.

### 오케스트레이션, 리뷰 루프, 카운슬

T3 스레드에서 독립 구현을 여러 워크트리로 나눌 때는 `t3-orchestrate`, 변경 하나를 다른 계열의 리뷰어로 반복 검토할 때는 `review-loop`, 설계나 변경을 세 계열의 플래그십으로 교차 검토하고 모두 만족할 때까지 고칠 때는 `council`을 사용합니다. 세 스킬은 `delegate_task`의 워크트리 자식을 쓰고, 용도별 제공자·모델 대응은 `skills/t3-orchestrate/references/targets.md`가 정합니다. Antigravity는 Auto 모드가 없으므로 자식에게 Full access를 명시해야 하며, 이것은 부모 스레드가 Full access일 때만 가능합니다.

기본 독립 리뷰어는 작성자와 다른 모델 계열 가운데 GPT가 아닌 계열입니다(작성자가 Claude이면 Antigravity의 Gemini, Gemini이면 Claude). GPT 계열(Codex)은 사람이 리뷰어로 직접 지정했을 때에만 씁니다. T3 안에서는 리뷰어가 `delegate_task`의 워크트리 자식으로 실행되므로 스레드 목록에서 진행을 추적할 수 있고, 끝난 뒤 `tree-unchanged.mjs`로 워크트리가 그대로인지 확인합니다. 사람이 Codex를 지정했고 T3 밖이면 읽기 전용 Codex 리뷰어 `codex/review.ts`를 씁니다. `--model`을 생략하면 `codex debug models`에서 현재 Sol 모델을 고르고, 읽기 전용 샌드박스와 네트워크·MCP·하위 agent 차단을 모델 호출 전에 확인합니다. Claude Code 스레드에서는 `hstack` 플러그인의 `hstack:reviewer` 하위 agent(`Read`, `Grep`, `Glob`만 사용)를 쓸 수 있습니다.

```bash
node codex/review.ts --cwd <worktree> --inspect-tools
node codex/review.ts --cwd <worktree> --brief "Read <review-brief.md> and review its supplied diff."
```

`review-loop`의 위험 등급 스크립트는 독립 리뷰 횟수의 하한을 정하며, `t3-orchestrate`도 같은 기준을 씁니다. 문서·테스트만 바꿔도 지시 문서나 보안 경계에 해당하면 상위 등급이 적용되며, 리뷰어는 놓친 보안 경계를 올릴 수 있습니다.

### 새 스레드로 인계

대화가 길어졌거나 다른 초점으로 이어 가려면 `t3-handoff` 스킬을 씁니다. 이 스킬은 목표, 현재 상태, 결정, 남은 일을 인계 문서로 정리하고, 그 문서를 첫 메시지로 받는 새 T3 스레드를 같은 checkout에 띄운 뒤 원래 스레드의 작업을 멈춥니다. 커밋하지 않은 변경은 새 worktree로 복사되지 않으므로, 따로 요청하지 않으면 같은 작업 공간을 그대로 넘깁니다. 문서만 필요하거나 T3 밖에서 일할 때는 `handoff`를 씁니다. T3 스레드에서 `handoff`를 불러도 새 스레드가 필요하면 `t3-handoff`로 안내합니다.

### 사람이 지켜볼 터미널 작업

개발 서버, 대화형 프롬프트, REPL, ssh, TUI처럼 사람이 진행을 지켜보거나 직접 입력해야 하는 터미널 작업은 `t3-terminal` 스킬로 [Herdr](https://github.com/herdrdev/herdr)의 workspace·tab·pane에 엽니다. 여기서 Herdr는 플러그인이나 에이전트 상태 연동 없이 일반 터미널 멀티플렉서로만 쓰입니다. 사람은 자신의 터미널에서 `herdr`를 실행해 그 화면에 붙고, 필요하면 직접 입력합니다. 이 스킬은 백그라운드 프로세스를 대신하지 않습니다. 사람이 볼 필요가 없는 조회·빌드·테스트와 백그라운드 작업은 평소 도구로 실행합니다.

### 스레드 안 인터랙티브 시각화

코드베이스 설명, 알고리즘 이해, 가정을 바꿔 보는 시뮬레이션(GTM 지표 등), 데이터 탐색처럼 사람이 직접 조작하면서 이해해야 하는 내용은 `t3-show` 스킬로 스레드 안에 띄웁니다. 화면에 보이는 사실은 에이전트가 셸에서 읽은 코드나 계산한 값에서 나오며, 페이지는 그 값과 자기 계산이 일치하는지 스스로 검사합니다. 페이지는 저장소를 쓸 수 없는 sandbox에서 실행되고 에이전트에게 값을 돌려보내지 못하므로, 고른 값을 에이전트에게 알려야 할 때는 화면에 표시된 값을 복사해 메시지로 보냅니다. 조작이 필요 없는 구조도는 `diagram-design`이 그리고, 다른 곳에 올릴 이미지 파일은 변환하지 않은 원본에서 만듭니다.

### MR 수명주기와 작업 모드

GitLab MR과 GitHub PR을 같은 스킬로 다룹니다. `file-mr`로 올리고, `babysit-mr`로 파이프라인과 리뷰를 지켜보며, `leaving-mr-comments`가 대신 다는 댓글의 형식을 정하고, `takeover`와 `modernize`가 남의 작업을 이어받거나 오래된 MR을 다시 맞춥니다. 저장소가 쓰는 리뷰 봇에 그 결과를 소비하는 스킬이 따로 있으면 이 스킬들은 그 스킬에 판단을 넘깁니다.

T3의 `watch_pull_request`와 `link_pull_request`는 GitLab MR URL도 받습니다. 파이프라인은 `Pipeline` 검사 하나로 보이고 승인과 rebase 필요 상태는 스레드를 깨우지 않습니다. T3 밖에서는 `skills/babysit-mr/scripts/mr-wait`가 GitLab과 GitHub를 모두 기다립니다.

작업 모드는 기본값이 아니며 사람이 작업마다 고릅니다. `/full-send`는 증명·리뷰·제출·감시·머지까지 맡기는 모드이고, `/full-stop`은 같은 일을 하되 사람이 머지할 수 있는 MR에서 멈춥니다. Codex에서는 `$full-send`, `$full-stop`으로 부릅니다. `full-send`는 사람이 직접 적은 허용 목록의 저장소에서만 머지하며, 목록이 없으면 `full-stop`으로 낮아집니다. 허용 목록에 있어도 워크트리에 CI 설정과 `verify-*` 검증 스킬(`verify-init`으로 만듭니다)이 없으면 `full-stop`으로 낮아집니다. `skills/full-send/scripts/harness-mode readiness`가 빠진 것을 보여 줍니다.

```text
# ${XDG_CONFIG_HOME:-~/.config}/harness/full-send-repos
github.com/<owner>/*
gitlab.example/<group>/<repo>
```

한 줄에 `<host>/<path>` 하나를 적고, `<host>/<owner>/*`는 그 아래 모든 저장소를 뜻합니다. `skills/full-send/scripts/harness-mode allowlist`가 현재 저장소의 판정을 보여 줍니다. 머지 가드 훅(Claude Code·agy 플러그인)과 Codex 실행 정책(`codex/harness.rules`)이 모드가 허락하지 않는 머지를 막습니다. 판정 표는 [AGENT-CONFIG](../AGENT-CONFIG.md#2-머지-가드와-작업-모드)에 있습니다. 허용 목록과 모드 파일은 에이전트도 쓸 수 있으므로 이 장치는 실수로 머지하는 것을 막는 장치이지 권한 체계가 아닙니다.

### 교정을 저장소의 장치로 옮기기

에이전트가 같은 실수를 되풀이할 때 지침 문장을 더하는 대신 저장소가 그 실수를 막게 하는 스킬들입니다. [`harness-flow`](../../skills/harness-flow/SKILL.md), `repo-bootstrap`, `verify-init`은 사람이 이름으로 부를 때만 실행됩니다. 순서가 기억나지 않으면 `/harness-flow`(Codex에서는 `$harness-flow`)를 부릅니다. 저장소의 상태를 읽어 다음에 쓸 스킬 하나와 그 이유를 알려 줍니다.

| 스킬 | 쓰는 때 | 저장소에 남는 것 |
| --- | --- | --- |
| `harness-flow` | 다음에 무엇을 할지 기억나지 않을 때 | 없음(읽기만 하고 다음 스킬을 알려 줍니다) |
| `repo-bootstrap` | 새 저장소를 시작할 때, 또는 기존 저장소에 check 명령이나 CI가 없을 때 | 기본 스택의 타입·린트·경계 규칙·테스트·CI와 단일 check 명령. 기존 저장소에는 check 명령, CI, 기존 위반을 고정한 린트 기준선만 |
| `codebase-design` | 함수 경계를 넘는 코드를 쓰기 전에 | 고른 모양과 그 경계를 강제하는 검사의 이름 |
| `correct` | 같은 실수로 다시 교정했을 때 | 실수를 막는 구조·타입·린트·테스트와 `AGENTS.md`의 규칙 표 |
| `no-prose` | 지침·스킬·문서 가운데 실제로 쓸모 있는 것만 남기고 싶을 때 | 산문 대신 들어선 검사, 줄어든 지침, 사전 등록한 비교 계획. 사람이 승인해 비교를 돌린 뒤에는 조건별 점수표와 그 규칙에 따른 삭제 |
| `verify-init` | 앱을 실제로 실행해 증명할 방법이 없을 때 | 저장소 전용 `verify-<앱>` 스킬과 기능 지도 |
| `formal-verify` | 상태 기계·동시성·파서처럼 예시 테스트가 닿지 않거나, 코드 변경 뒤 기존 정형 검증의 드리프트를 점검할 때 | 다시 돌릴 수 있는 속성 검사·`.agents/skills/formal-<영역>/`와 `AGENTS.md` 규칙 표 행 |
| `hard-oracle` | 성능 10x~100x·코드 50% 무손실 감량·반례 사냥·주관적 요청이나 위임 브리프를 반증 가능한 오라클과 안전핀으로 재설계·실행할 때 | 오라클 계약·전/후 정량 비교표·불가침 경계 무결성·정직한 하한선 근거(또는 다듬은 브리프) |

이미 코드가 있는 저장소에도 그대로 씁니다. `repo-init`으로 규칙 표를 만들고, check 명령이나 CI 가운데 하나라도 없으면 `repo-bootstrap`의 "기존 저장소" 절을 따르고, `verify-init`으로 검증 스킬을 만든 뒤, 이후에는 `correct`로 부채를 하나씩 검사로 옮깁니다. 기존 코드를 템플릿으로 덮어쓰는 단계는 없습니다.

기본 스택은 [`skills/repo-bootstrap/STACKS.md`](../../skills/repo-bootstrap/STACKS.md)가 정하며 지금은 TypeScript 하나입니다. `file-mr`은 MR 본문에 증거 절을 두어, 리뷰하는 사람이 diff보다 먼저 관측된 증거를 보게 합니다.

### 만들 것을 정하기

만들 것이 정해지기 전에 쓰는 스킬들입니다. 각 스킬은 혼자서도 쓰이며, 이어 쓰는 순서는 `harness-flow`가 안내합니다. 결과물은 장소를 말하지 않으면 `$XDG_RUNTIME_DIR/hstack/<스킬>/<주제>/`에 둡니다. 이 경로는 보통 메모리 공간이라 재시작하면 사라집니다. `XDG_RUNTIME_DIR`이 없으면 `$TMPDIR`, 그것도 없으면 `/tmp` 아래에 두며, 그 경로가 언제 비워지는지는 호스트에 달려 있습니다.

| 스킬 | 쓰는 때 | 남는 것 |
| --- | --- | --- |
| `brainstorming` | 무엇을 할지 모르거나 대안이 필요할 때 | 사람이 고른 두세 방향(`directions.md`) |
| `akinator` | 원하는 것을 말로 정리하지 못하거나, 배경을 모르는 채 결정해야 할 때 | 예·아니오 질문으로 좁힌 브리프(`brief.md`)와 에이전트가 대신 정한 가정 |
| `pm` | 제품이나 기능을 무엇으로 만들지, 무엇부터 확인할지 정하거나, 제품 전략·가치 제안·가격·수익화 정책·제품 지표 체계·OKR·성과 중심 로드맵·스프린트 운영을 설계하고, PRD 작성·출시 전 위험 점검·기능 요청 분류 및 우선순위·제품 사용자·시장 조사·A/B 테스트·코호트 분석(설계 포함)·이해관계자 지도를 할 때 | 범주·근거·조치가 붙은 가정 지도(`assumption-map.md`), 제품 전략·스타트업 캔버스·6부 JTBD 가치 제안(`strategy-canvas.md`, `startup-canvas.md`, `value-proposition.md`), 모델 비교·시나리오 수익·전환 계획·실험이 있는 가격 전략(`pricing-strategy.md`), North Star·입력·건강·역지표·경보 임계값과 검토 주기가 있는 대시보드 명세(`metrics-dashboard.md`), SRM·검정력·가드레일 기반 A/B 테스트 분석(`ab-test-analysis.md`)과 우측 절단을 반영한 코호트 리텐션 분석·후속 조사 계획(`cohort-analysis.md`) 또는 원시 자료 없는 분석 설계서(`analytics-design.md`), 분기 OKR 후보안(`okr-plan.md`), 고객 문제 중심 기능 요청 분류·우선순위(`feature-triage.md`)와 성과 중심 로드맵(`outcome-roadmap.md`, 통합 `feature-triage-roadmap.md`·`okr-roadmap.md`·`planning-bundle.md`), 용량·버퍼·DoR·DoD 기반 스프린트 계획(`sprint-plan.md`)·회고(`sprint-retro.md`)·Power × Interest 이해관계자 지도와 소통 계획·RACI(`stakeholder-map.md`, 통합 `delivery-bundle.md`), 성공 기준과 가정·열린 질문이 있는 PRD, 출시 전 점검표(`risk-review.md`), 고객 여정 지도·인터뷰 질문지·사용자 분석(`user-research.md`), 시장 규모(TAM·SAM·SOM) 추정과 직·간접 경쟁 분석(`market-research.md`). 발상·선호 질문·외부 1차 자료 확인·회의록·대외 출시 공지는 `brainstorming`, `akinator`, `research`, `writing-for-humans`, `marketing`에 넘깁니다 |
| `prototype` | 방향이 맞는지 써 봐야 알 수 있을 때 | 실제 제품처럼 보이는 시제품. 설명은 화면이 아니라 답에 적습니다 |

`brainstorming`은 한 회차에 아이디어를 셋까지만 내고, 회차마다 지금까지 고른 방향과 끝내는 법을 함께 보여 줍니다. 고른 아이디어를 자세히 채우는 일은 하지 않습니다.

`akinator`는 한 번에 질문 하나만 합니다. 선택지 넷과 자유 입력을 받는 질문 대화상자가 있는 환경에서는 예, 그럴 겁니다, 아닐 겁니다, 아니오 가운데 고르고, 모르겠습니다와 자유 서술은 입력란에 적습니다. 그런 대화상자가 없으면 답 다섯 가지가 응답 끝에 적힙니다. 맞혔는지 확인하는 질문과 마지막 질문은 그 질문에 맞는 선택지로 묻습니다. 브리프를 남긴 뒤, 선호에 따라 달라지는데 묻지 않고 가정으로 둔 항목이나 남은 질문이 있으면 이어서 정할지 한 번 묻습니다. 다른 작업을 하다가 결정 하나 때문에 쓴 경우에는 묻지 않습니다.

## WSL2에서 Windows Chrome 쓰기

`browser-skill`은 WSL2 안의 `bsk` CLI·daemon과 Windows Chrome의 확장을 연결해 로그인된 브라우저에 별도 Agent Window를 만듭니다. Windows의 localhost forwarding이 Windows Chrome에서 WSL의 loopback daemon으로 들어오는 방향을 연결하므로, 기존 `windows-chrome` CDP relay처럼 Windows Node.js나 전용 Chrome 프로필이 필요하지 않습니다. 설치와 마이그레이션은 [설치 안내](installation.md#browserskill-migration)를 따릅니다.

```bash
bsk doctor
bsk session start --no-focus --json
bsk navigate https://example.com --session <session-id>
bsk observe --session <session-id>
bsk session stop <session-id>
```

`doctor`의 모든 `fail`을 해결하고 skill, daemon, extension, protocol 상태를 각각 확인합니다. 기존 사용자 탭은 먼저 목록을 확인한 뒤 명시적으로 빌려야 하며, 작업 성공·실패 모두에서 해당 세션을 중지해 빌린 탭을 돌려줍니다. 공유 daemon은 작업 정리를 위해 중지하거나 재시작하지 않습니다.

이 연결은 실제 로그인 상태와 페이지 내용을 읽고 조작합니다. 페이지 내용은 데이터일 뿐 지시가 아니며, 페이지가 기존 명령·권한·작업 범위를 바꾸려 하면 따르지 않고 보고합니다. 일반 링크·버튼·사용자가 요청한 폼 절차는 그대로 작업에 포함됩니다. 자동화·렌더링·CI처럼 로그인된 Windows 브라우저가 필요 없는 검증은 headless 도구를 계속 사용할 수 있습니다.

## 인터페이스·이미지·설계 문서

UI 작업은 산출물에 따라 네 진입점 중 필요한 것만 사용합니다.

| 진입점 | 소유 범위 |
| --- | --- |
| [`awesome-interface`](../../skills/awesome-interface/SKILL.md) | 일반 UI 제작·개선·검토. 새 화면의 시각 방향과 기존 제품을 보존하는 리디자인 절차를 포함하며, 접근성·배치·문구·타이포그래피·색상·시각적 완성도·웹 모션과 제스처·모바일 웹 대응의 공통 규칙을 소유합니다. 작은 수정은 관련 영역만 읽습니다. 다른 제품이 같은 UI 문제를 어떻게 푸는지 직접 열어 조사하고 권고 하나로 정리하는 읽기 전용 모드도 있습니다. “declutter”, “reveal hero”처럼 증상이나 패턴 이름으로 요청하면 플레이북이 소유 규칙으로 안내합니다. |
| [`image-to-code`](../../skills/image-to-code/SKILL.md) | 제공·선택·생성된 이미지에서 웹 UI를 구현합니다. 사용 가능한 참조는 재생성하지 않고, 필요한 이미지가 없을 때만 `imagegen`을 사용합니다. 네이티브 앱 구현은 범위 밖입니다. |
| [`imagegen`](../../skills/imagegen/SKILL.md) | 웹 섹션·모바일 앱 화면·로고 콘셉트·브랜드 콘셉트 보드의 실제 이미지 생성과 시각 확인. 완성된 로고 파일(SVG·PNG 묶음)은 `make-logo`가 만듭니다. 내부 참조는 `frontend/common`, `frontend/web`, `frontend/mobile`, `logo`, `brandkit`이며 별도 등록 스킬이 아닙니다. |
| [`design-md`](../../skills/design-md/SKILL.md) | 명시적으로 요청한 설계 문서의 추출·작성·갱신. 기존 문서 소유 경로를 우선하며 현재 구현·승인된 의도·제안·미확인을 구분합니다. Stitch는 선택적 어댑터입니다. 요청하면 세션의 디자인 교정을 규칙으로 제안하고, 승인받은 항목만 기록합니다. 컴포넌트 하나의 문서 항목과, 구현 값이 프로젝트의 기존 토큰에 어떻게 대응하는지 보여 주는 읽기 전용 보고도 만듭니다. |

- “awesome-interface로 이 오류 문구만 고쳐 주세요.”
- “이 화면을 전체 검토하되 수정하지 마세요.”
- “현재 브랜치의 UI 변경을 리뷰하고 회귀를 구분해 주세요.”
- “이 컴포넌트의 긴 문구·좁은 화면 스트레스 테스트를 해주세요.”
- “원본을 유지하면서 두 디자인 대안을 비교하게 해주세요.”
- “명령 메뉴를 잘 만든 앱들은 어떻게 하는지 조사해서, 우리는 어떻게 만들지 하나로 정해 주세요.”
- “기존 로고·가격·결제 동작을 보존하며 이 페이지를 리디자인해 주세요.”
- “기존 라이브러리를 유지하며 웹 드로어의 스와이프·재드래그·동작 줄이기 설정 대응을 검토해 주세요.”
- “image-to-code로 이 승인된 스크린샷을 기존 웹 앱에 구현해 주세요.”
- “imagegen으로 웹 섹션 3개의 참조 이미지를 만들고, 상세 이미지는 별도로 표시해 주세요.”
- “imagegen으로 Android 화면 흐름 / 기존 로고를 보존한 브랜드 콘셉트 보드를 만들어 주세요.”
- “imagegen으로 합성 브랜드 NORI의 워드마크 / 심벌 / 마스코트 / 조합형 / 엠블럼 중 지정한 유형의 독립 로고 후보를 만들어 주세요.”
- “design-md로 현재 토큰과 컴포넌트의 설계 문서를 기존 문서 경로에 갱신해 주세요.”
- “design-md로 이번 세션에서 제가 고친 디자인을 규칙으로 정리해 주세요.”

리뷰만 요청하면 소스를 수정하지 않습니다. 변경 리뷰·스트레스·대안 생성·외부 UI 설명은 해당 작업을 명시적으로 요청했을 때만 수행합니다. 이 구분은 스킬 내부의 행동 조건이며 호스트가 기능별 호출을 강제 차단한다는 뜻은 아닙니다. 기존 색상 표기·토큰·컴포넌트를 유지하며 마이그레이션은 별도 요청이 필요합니다.

네 스킬을 순서대로 모두 실행하는 파이프라인은 아닙니다. 작은 UI 수정에 이미지 생성이나 `DESIGN.md`를 요구하지 않습니다. 이미지 생성 단계의 코드 작성 금지는 이미지 인계에서 끝나며, `image-to-code`는 실제 웹 구현과 실행 검증을 이어갑니다. 이미지의 경로·섹션/화면/로고/보드 역할·primary/detail·viewport/플랫폼/사용 크기·보존/제안·알려진 문구/토큰/에셋·미확인 동작을 응답이나 기존 브리프로 전달하며 별도 manifest는 만들지 않습니다.

`imagegen`은 환경에 실제 제공된 이미지 도구를 확인해 사용합니다. 도구가 없으면 생성 실패 범위를 알리고 가짜 이미지·코드로 대신하지 않습니다. 정적 화면은 반응형·상호작용·접근성 준수의 증거가 아니며, 로고 콘셉트와 브랜드 보드는 벡터 로고·정확한 폰트 윤곽/파일·상표 검토·인쇄용 원본을 뜻하지 않습니다. 일반 사진·다이어그램·슬라이드는 이 스킬의 UI/로고/브랜드 범위와 구분합니다.

독립 로고는 [Logo](../../skills/imagegen/references/logo.md) 분기가 유형·배치·스타일을 구분해 처리합니다. [둥근 IP 프리셋](../../skills/imagegen/references/logo/rounded-ip.md)은 해당 캐릭터 방향을 선택했을 때만 읽습니다. 기존 로고로 보드만 만드는 요청은 `brandkit`에서 자산을 보존하고, 새 로고와 보드를 함께 요청하면 로고 방향을 먼저 정해 재사용합니다. 상세 검수 기준은 각 분기에서 소유합니다.

설치는 `mise run install`의 스킬 링크 경로를 사용합니다. 이미 설치된 `better-*`, `interface-review`, `break`, `variant`, `explain-interface`를 교체할 때에는 먼저 수정본과 참조를 탐색 경로 밖에 백업하고 설치 관리자의 등록 여부를 확인합니다. 등록된 항목은 관리자의 제거 명령을 사용하고, 미등록 사본은 백업 후 탐색 경로에서 옮깁니다. 새 스킬과 이전 사본을 함께 활성화하지 않습니다. 설치 직후 기존 대화의 목록은 그대로일 수 있으므로 새 세션에서 확인합니다.

검증용 합성 입력과 기대 동작은 각 스킬의 `evals/evals.json`에 있습니다: [UI](../../skills/awesome-interface/evals/evals.json), [이미지 기반 구현](../../skills/image-to-code/evals/evals.json), [이미지 생성](../../skills/imagegen/evals/evals.json), [설계 문서](../../skills/design-md/evals/evals.json). `files`가 있는 사례는 fixture를 같은 상대 경로로 배치한 격리 작업공간에서 실행합니다. 계획 전용 사례는 지시·단계·보존 경계를 검증하며 실제 생성이나 구현의 성공을 증명하지 않습니다. 실제 모델 응답과 캡처는 버전 관리하지 않습니다.

`awesome-interface`를 스킬 없음과 `emilkowalski/skills`의 스킬 16개에 견주어 같은 과제로 비교하는 스위트는 [`evals/compare/`](../../skills/awesome-interface/evals/compare/)에 있습니다. 실행·채점·반복 비교 방법은 [`scripts/skill-eval/README.md`](../../scripts/skill-eval/README.md)를 따릅니다. 실행기는 평가받는 에이전트와 판정자로 유료 모델을 호출합니다.

### 폰트와 로고

폰트와 로고는 이미지가 아니라 실제 파일로 넘겨야 할 때 다음 두 스킬을 사용합니다. 로고 콘셉트 이미지만 필요하면 `imagegen`을 사용합니다.

| 진입점 | 소유 범위 |
| --- | --- |
| [`make-font`](../../skills/make-font/SKILL.md) | 사람이 좋아하는 폰트를 측정하고, 사람이 승인한 OFL-1.1 가변 폰트 하나를 그 측정값에 맞춰 변형합니다. 결과는 새 이름의 OFL 폰트, 웹 폰트, 폰트 북입니다. 참고 폰트의 윤곽은 복사하지 않습니다. 한글도 구조별로 측정하고 변형하며, 한글 기반은 `scripts/bases.json`에 고정한 폰트(현재 Noto Sans KR)만 받습니다. |
| [`make-logo`](../../skills/make-logo/SKILL.md) | 참고 로고와 Are.na 수집 이미지에서 비례를 측정하고, 도형·OFL 폰트·허용된 아이콘 세트로 독창적인 마크를 만들어 여섯 방향의 로고 북으로 보여 줍니다. 참고 로고는 비례 측정과 거리 검사에 쓰며, 트레이싱은 사람이 권리를 진술한 원본 파일에만 합니다. |

- “make-font로 이 스크린숏 세 장과 비슷한 비례의 본문용 폰트를 만들어 주세요. 한글도 필요합니다.”
- “make-logo로 이 로고들과 비슷한 느낌이되 우리 제품만의 마크를 만들어 주세요. 이 스케치는 제가 직접 그렸습니다.”

두 스킬의 Python 스크립트는 `uv run`으로 실행합니다. make-font는 Python 3.12를, make-logo는 3.10 이상을 선언하며, 관문 테스트는 3.12에서 실행합니다. 기반 폰트의 승인, 트레이싱 원본에 대한 권리 진술, 최종 방향 선택은 사람이 답합니다. 스크립트는 기반 폰트 승인과 트레이싱 권리 진술을 해당 파일의 sha256에 묶어 기록합니다. 최종 방향 선택은 에이전트가 질문과 답을 `brief.json`의 `choice`에 원문 그대로 적으며, 패키지 단계는 이 기록을 검사하지 않습니다. 무인 실행에서는 그 질문 앞에서 멈춥니다. 거리 검사를 통과했다는 것은 주어진 참고 자료와 가깝지 않다는 뜻일 뿐입니다. 참고 이미지 가운데 파일은 읽었지만 비교할 수 있는 마크로 해석할 수 없는 것이 있으면, 검사는 `not-comparable`로 멈추고 `check.json`을 남기지 않습니다. 모든 참고 이미지를 읽었지만 비교할 대상이 하나도 없으면(예: 빈 참고 폴더) 거리 행은 `not checked`로 표시되고 빌드는 통과할 수 있으므로, 그 통과는 거리에 대한 증거가 되지 않습니다. 산출물의 상표 검토와 법적 판단은 사람이 맡으며, `make-logo`는 그 검토에 쓸 상표 검색 시트를 함께 만듭니다. 관문 테스트는 [`docs/agents/testing.md`](../agents/testing.md#make-font-and-make-logo-gates)의 명령으로 실행합니다.

## 마케팅

[`marketing`](../../skills/marketing/SKILL.md)은 포지셔닝·출시·PR·커뮤니티와 크리에이터 성장·마케팅 카피·소셜 게시물·SEO·가입과 온보딩 전환·마케팅 측정을 하나의 진입점에서 다룹니다. 요청에 필요한 영역의 참조만 읽고, UI 구현·이미지 생성·슬라이드·일반 조사는 각 소유 스킬로 넘깁니다.

모든 산출물은 대상 레포의 근거에 묶입니다. 레포 지침이 가리키는 마케팅 컨텍스트를 먼저 읽고, 없으면 코드·승인된 결정과 정책·요구사항·전략 초안 순서로 출처를 읽습니다. 제품 주장마다 근거 경로·상태·날짜를 claim ledger에 남기며, 초안 문서가 승인 문서나 코드와 충돌하면 그 충돌을 함께 보고합니다. 마케팅 컨텍스트 문서는 요청할 때만 만들고 위치는 대상 레포의 문서 관례를 따릅니다.

게시·발송·예약·디렉터리 제출·크리에이터나 기자 연락·광고 집행·라이브 추적 변경은 초안까지만 만듭니다. 실행은 대상 계정·수신자·최종 문구·시점을 명시적으로 승인받은 뒤에 합니다. 정기 실행은 T3 예약 작업으로 따로 요청하며, 무인 실행은 결과를 쌓아 두고 사람에게 묻지 않습니다.

- “오픈 베타 공지용 X 게시물 3개를 써 주세요. 게시는 하지 마세요.”
- “출시 전 SEO 상태를 점검하고 우선순위가 있는 결과만 주세요.”
- “이 레포에 마케팅 컨텍스트 문서를 만들어 주세요.”

검증용 합성 입력은 [marketing evals](../../skills/marketing/evals/evals.json)에 있으며, 가상 제품 fixture를 사례별 격리 작업공간에 복사해 실행합니다. 실제 모델 응답은 버전 관리하지 않습니다.

한국어·영어·일본어로 쓰는 SNS·블로그 글과 기술 문서는 `writing-for-humans`의 언어별 스타일 레퍼런스([한국어](../../skills/writing-for-humans/references/style-ko.md), [English](../../skills/writing-for-humans/references/style-en.md), [日本語](../../skills/writing-for-humans/references/style-ja.md))를 따릅니다. 화면 문구의 언어별 규칙은 `awesome-interface`의 [문구 참조](../../skills/awesome-interface/references/writing.md#language-specific-copy)에 있습니다. 문서 다듬기 평가 사례는 [writing-for-humans evals](../../skills/writing-for-humans/evals/evals.json)에 있습니다.

## 다이어그램과 문서 양식

[`diagram-design`](../../skills/diagram-design/SKILL.md)은 상류의 의미 패턴, 유형별 배치, 브랜드 디자인, import/export를 유지하는 다이어그램 스킬입니다. 40개 유형의 지침을 모두 포함하며, [로컬 갤러리](../../skills/diagram-design/assets/harness-gallery.html)에는 한국어와 Slate 문서 테마를 적용한 합성 예제 네 개가 있습니다.

- “diagram-design으로 검토 대기열의 병목을 설명해 주세요. 360px 모바일 문서에 들어갑니다.”
- “이 Mermaid를 다시 설계해 주세요. 원본 관계를 보존하고 모바일용 개요와 상세를 나누세요.”
- “writing-for-humans의 설계 문서에 맞춰 그림을 만들고 HTML과 Word로 패키징해 주세요.”
- “Next.js와 Hono를 Vercel에 올리고 Neon, Clerk, Stripe를 쓰는 구성을 공식 로고로 그려 주세요. 라이트와 다크를 한 파일로 주세요.”
- “AWS 표기 규약대로 CloudFront, ALB, Fargate, RDS 구성을 그리고 React 컴포넌트로도 주세요.”

스택을 설명하는 그림은 [로고 모드](../../skills/diagram-design/references/primitive-logos.md)로 svgl, devicon, gilbarbara/logos, AWS 공식 아이콘 패키지에서 공식 로고를 가져옵니다. 로고는 색을 바꾸지 않고 `data:` URI로만 넣으며, 스크립트나 외부 참조가 있는 SVG는 받지 않습니다. 로고 파일과 로고가 들어간 결과물은 저장소에 커밋하지 않습니다. AWS 구성은 [AWS 표기 규약](../../skills/diagram-design/references/vendor-aws.md)을 따르고, 한 파일로 두 테마를 내보내는 방식은 [이중 테마 규약](../../skills/diagram-design/references/theme-dual.md)에 있습니다. 이 부분은 [caru-ini/stack-diagram](https://github.com/caru-ini/stack-diagram)(MIT)에서 가져와 4px 격자와 편집 디자인 규칙에 맞게 고친 것입니다.

에이전트는 그림을 넘기기 전에 `scripts/render_check.py`로 렌더링한 PNG를 직접 보고 확인합니다. 이 스크립트는 글자 겹침, 캔버스 밖으로 잘린 글자, 깨진 로고, Noto Sans KR 미로딩을 자동으로 보고합니다. Playwright가 설치되어 있지 않으면 `uv run --with playwright`로 시스템 Python을 바꾸지 않고 실행합니다.

문서에 넣는 그림은 기본적으로 데스크톱 본문 폭에 맞춰 가로로 그리고, 휴대폰에서는 비율을 유지한 채 축소됩니다. 모바일용 재배치는 모바일 독자를 요청했을 때만 적용합니다. [모바일 분류](../../skills/diagram-design/references/mobile.md)는 유형이 아니라 측정한 개별 산출물에 적용됩니다. 상류 예제나 유형 이름만으로 모바일 지원을 주장하지 않습니다. 모바일이 필요한 그림은 실제 문서에 삽입한 상태로 360px과 1280px에서 검수합니다. 재배치하거나 나눌 때에는 관계, 축, 시간, 포함 의미를 보존하며, 폭만 줄이거나 글자를 숨겨 통과시키지 않습니다.

[문서 적용 규칙](../../skills/diagram-design/references/harness-documents.md)은 `writing-for-humans`의 장르, 색, 서체를 그림에 적용합니다. 본문 Markdown과 그림 HTML이 원본이며, 문서용 SVG와 Word용 PNG는 그림 HTML에서 내보내는 파생 산출물입니다. Markdown과 HTML에는 SVG를 사용하고 Word에는 PNG를 사용합니다. 완성한 HTML은 외부 폰트 요청과 스크립트가 없어야 하며, 그림은 독립 출력뿐 아니라 실제 HTML 또는 Word 문서에서도 확인합니다.

생성 도구에 그림을 맡길 때에도 유형, 모바일 조건, 문서 테마를 입력으로 전달하고 결과를 직접 렌더링해 검수합니다. 특정 생성기의 성공 사례를 다른 그림의 품질 보증으로 일반화하지 않습니다. 설치 전환은 [설치 안내](installation.md#diagram-skill-migration)를 따릅니다.

### README

[`make-readme`](../../skills/make-readme/SKILL.md)는 README를 새로 쓰거나, 길어진 README를 줄이거나, 코드와 어긋난 README를 맞춥니다. README에는 무엇인지와 첫 실행만 두고, 옵션·스키마·API처럼 소스가 가진 목록은 소스를 가리키거나 생성 블록과 검사 명령으로 묶습니다. 그림은 GitHub와 GitLab에서 똑같이 보이는 것(Mermaid, 커밋한 VHS `.tape`에서 만든 GIF)만 넣습니다. 근거로 삼은 지침과 측정한 README는 스킬의 `METHOD.md`에 있습니다.

- “이 CLI에 README를 써 주세요. 데모 GIF도 넣어 주세요. GitHub와 사내 GitLab에 같이 올라갑니다.”
- “옵션을 바꿨는데 README가 옛날 그대로예요. 최신으로 맞추고 다시 어긋나지 않게 해 주세요.”

`scripts/readme-check.mjs`는 없는 파일을 가리키는 상대 링크와 이미지를 오류로, 한 호스트에서만 렌더링되는 문법(`<picture>`, `<video>`, `[[_TOC_]]`, `{width=...}`, `#gh-dark-mode-only`)과 배지 묶음·이모지 제목·손으로 쓴 목차를 경고로 보고합니다. 렌더링 결과를 GitHub나 GitLab에서 실제로 보지는 않습니다.

### 짧은 영상과 GIF

[`make-video`](../../skills/make-video/SKILL.md)는 README, PR, 문서, 웹사이트에 넣을 짧은 영상, GIF, 애니메이션을 만듭니다. 웹 앱 화면 데모와 코드로 합성한 배경음을 깐 제품 소개 영상, 랜딩 페이지의 배경·기능 영상도 맡으며, 내레이션과 생성형 AI 영상은 다루지 않습니다. 결과물은 그 파일을 다시 만드는 원본(VHS `.tape`, 렌더링 스크립트)과 함께 작업 공간에 둡니다. 터미널 데모는 `mktemp -d`로 만든 `HOME`에서 녹화하고, 데모한 출력을 기다리는 `Wait+Screen`을 두어 그 출력이 나오지 않으면 렌더링이 실패하게 합니다. 렌더링한 영상은 `ffprobe`로 측정하고, Antigravity CLI(`agy`)의 Gemini 4 Neon에게 MP4로 보여 검토받습니다. 소리는 Gemini에게 들려 주지 않고 `ebur128`로 음량과 true peak를 잽니다. 웹페이지에 넣는 영상은 소리 트랙 없는 WebM·MP4와 포스터로 내고, 멈춤 버튼과 `prefers-reduced-motion` 처리를 갖춘 마크업을 함께 줍니다. 측정 결과와 참고한 공개 스킬은 스킬의 `METHOD.md`에 있습니다.

- “notekeep을 처음 써 보는 흐름을 보여 주는 데모 GIF를 만들어 주세요. PR 설명에 붙일 거예요.”
- “재시도 간격이 어떻게 늘어나는지 보여 주는 6초 정도의 애니메이션을 GIF와 MP4로 만들어 주세요.”
- “설정에서 다크 모드를 켜는 흐름을 짧은 영상으로 만들어 주세요. 랜딩 페이지 기능 소개 섹션에 GIF 대신 넣을 거예요.”

## 유튜브 영상 조사

[`yt-research`](../../skills/yt-research/SKILL.md)는 `yt-dlp`와 Gemini 4 Neon(`antigravity/gemini-4-neon`)으로 유튜브 영상·재생목록·검색 결과를 조사합니다. 단순 메타데이터 조회는 영상 다운로드 없이 바로 답하고, 화면 속 코드·슬라이드·다이어그램 판독이나 무자막 음성 확인이 필요할 때만 해당 구간을 잘라 영상 모델에 넘긴 뒤 원본 타임스탬프와 근거 출처를 구분해 정리합니다. 구체적인 호출 절차는 [`SKILL.md`](../../skills/yt-research/SKILL.md)에, 실측과 비교 결과는 [`METHOD.md`](../../skills/yt-research/METHOD.md)에 있습니다.

- “이 유튜브 영상에서 화면에 그리는 다이어그램의 정확한 표기와 색상·배치 규칙을 타임스탬프와 함께 정리해 주세요.”
- “이 긴 튜토리얼 영상에서 MCP 서버 설정 구간만 찾아 화면에 입력한 명령어와 URL을 조사 노트로 정리해 주세요.”
- “이 유튜브 영상의 제목, 채널명, 재생 시간, 업로드 날짜만 빠르게 알려 주세요.”
