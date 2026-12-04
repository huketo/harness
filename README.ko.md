# Harness

[English](README.md) · [한국어](README.ko.md)

**공유 스킬, T3 Code 통합, 가드레일, 보호된 자동화를 버전 관리하는 개인용 코딩 에이전트 워크스테이션 설정입니다.**

Harness는 에이전트를 Claude Code, Codex CLI, Antigravity CLI(`agy`) 기반의 스레드로 실행하는 기존 [T3 Code](https://github.com/pingdotgg/t3code) 워크스테이션을 구성합니다. Harness는 독립 에이전트나 호스팅 서비스, 이 도구들의 대체품이 아니라 개인 설정과 확장을 공개하는 쇼케이스입니다. [Herdr](https://github.com/herdrdev/herdr)는 사람이 지켜보는 터미널 작업을 위한 일반 터미널 멀티플렉서로만 남아 있습니다. 은퇴한 Herdr 에이전트 런타임, Oh My Pi, 벤치마크 소스는 [`archived/`](archived/)에 동결해 두었으며, 어떤 설치나 실행도 이 소스를 사용하지 않습니다.

[설치](docs/guides/installation.md) · [문서](docs/index.md) · [사용법](docs/guides/usage.md) · [재사용 정책](CONTRIBUTING.md) · [MIT 라이선스](LICENSE)

## 추가되는 기능

| 기능 | 제공 내용 |
| --- | --- |
| 공유 스킬 | 저장소 소유 지침을 Claude Code·Codex·AGY에 연결합니다. 편입 자료의 원저작자 고지는 유지합니다. |
| UI 디자인 작업 | 일반 UI 제작·검토, 이미지 기반 웹 구현, UI·브랜드 참조 이미지 생성, 선택적 설계 문서를 네 스킬로 구분합니다. 이미지·문서 생성은 필수 단계가 아닙니다. `make-font`는 사람이 승인한 OFL-1.1 가변 폰트 하나만 기반으로 삼아 참고 폰트에서 측정한 값에 맞추며, 한글도 측정하고 변형합니다. `make-logo`는 참고 로고에서 비례를 측정하고 결과 마크와 참고 로고의 거리를 검사하며, 사람이 권리를 진술한 원본 파일만 트레이싱합니다. 두 스킬은 `uv`로 스크립트를 실행합니다(make-font는 Python 3.12, make-logo는 Python 3.10 이상을 선언하며, 관문 테스트는 3.12에서 실행합니다). 산출물의 상표 검토와 법적 판단은 사람이 맡습니다. [사용법](docs/guides/usage.md)을 참고하세요. |
| T3 Code 경로 | `t3-orchestrate`, `review-loop`, `council`이 T3의 오케스트레이션 도구로 작업을 위임합니다. `t3-handoff`는 인계 문서를 첫 메시지로 받는 새 스레드에서 작업을 이어 갑니다. [T3 사람 개입 규칙](docs/agents/hitl.md)이 질문을 스레드로 보내고, `codex/review.ts`가 T3 밖에서 Codex의 읽기 전용 샌드박스로 독립 리뷰를 실행하고(T3 안의 Codex 리뷰어는 `delegate_task` 자식으로 실행됩니다), `t3/scheduled/guard.mjs`가 예약 작업에 시간 초과와 실행 횟수 제한을 더합니다. |
| 지켜보는 터미널 작업 | `t3-terminal`이 개발 서버, 대화형 프롬프트, REPL, ssh, TUI처럼 사람이 지켜보거나 직접 입력해야 하는 작업을 Herdr의 workspace·tab·pane에 엽니다. 백그라운드 프로세스를 대신하지는 않습니다. |
| 인터랙티브 시각화 | `t3-show`가 `html_render`로 스레드 안에 직접 조작하는 화면을 만듭니다. 코드베이스 지도, 알고리즘 단계 실행, GTM 지표 같은 가정 조절 시뮬레이션, 데이터 탐색이 대상입니다. 각 화면은 셸에서 읽은 코드나 계산한 값을 근거로 자체 검사를 수행하며, 띄우기 전에 `html_preview`에서 조작까지 실행해 확인합니다. |
| MR 수명주기와 작업 모드 | tstack에서 편입한 GitLab MR·GitHub PR 스킬(`file-mr`, `babysit-mr`, `leaving-mr-comments`, `takeover`, `modernize`)과 사람이 고르는 `full-send`·`full-stop` 모드를 제공합니다. Claude Code·AGY용 `hstack` 플러그인의 머지 가드 훅과 Codex용 `codex/harness.rules`가 모드가 허락하지 않는 머지를 막으며, `full-send`는 사람이 허용 목록에 적은 저장소 가운데 CI 설정과 `verify-*` 검증 스킬이 있는 곳에서만 머지합니다. [AGENT-CONFIG](docs/AGENT-CONFIG.md)를 참고하세요. |
| 교정을 저장소 구조로 | `repo-bootstrap`이 잘못된 import가 실패하는 경계 규칙을 갖춘 기본 스택을 설치하고, `codebase-design`이 모양을 스케치해 그것을 강제할 장치를 정하며, `correct`가 두 번 반복된 실수를 타입·린트·테스트로 옮깁니다. `verify-init`은 저장소 전용 검증 스킬과 기능 지도를 만들고, `formal-verify`는 속성을 모델 검사기·코드 검증기·생성 입력으로 확인하고 코드 변경 뒤 드리프트를 동기화하며, `hard-oracle`은 성능 10x~100x·50% 무손실 감량·반례 사냥·시각 노이즈 감축 같은 극단 목표를 반증 가능한 오라클·불가침 경계·읽기 전용 1차 진단·정직한 하한선 종료와 묶어 실행하거나 브리프로 재설계합니다. `make-skill`은 같은 순서를 스킬에 적용합니다. 글보다 검사와 도구를 먼저 찾고, 직접 만든 절차보다 알려진 방법론을 먼저 찾으며, 스킬을 쓰기 전에 스킬 없이 사례를 실행합니다. 기존 저장소에도 쓸 수 있으며, `harness-flow`가 저장소에 이미 있는 것을 읽어 다음에 쓸 스킬을 알려 줍니다. 일부는 pstack에서 편입했습니다. [사용법](docs/guides/usage.md)을 참고하세요. |
| 만들 것을 정하기 | `brainstorming`이 서로 다른 각도의 아이디어를 펼쳐 사람이 반응하게 하고, `akinator`가 예·아니오 질문을 하나씩 물어 원하는 것을 좁히며 대신 정한 가정을 기록하고, `prototype`이 실제 제품처럼 써 볼 시제품을 만듭니다. `pm`은 제품의 내용을 맡아 위험 가정을 찾고 무엇부터 확인할지 정하며, 시장·사용자·가격·지표·실험·운영에 관한 사실을 파일이나 인용한 출처에 묶고, 제품 전략·스타트업 및 사업 모델 캔버스·6부 JTBD 가치 제안과 전환 계획·실험이 붙은 가격·수익화 정책, North Star·입력·건강·역지표·경보 임계값이 있는 제품 지표 대시보드 명세를 설계하며, 성공 기준과 가정이 표시된 PRD를 쓰고 출시 전 위험을 점검하며, 고객 여정 지도와 Mom Test 인터뷰 질문지, 시장 규모(TAM·SAM·SOM) 추정과 직·간접 경쟁 분석, A/B 테스트·코호트 분석 설계와 결과 분석(SRM·검정력·가드레일·출시 판단, 우측 절단을 반영한 리텐션 분석·후속 조사 계획), North Star·건강 지표와 연결된 분기 OKR 후보 3개 안, 고객 문제 중심 기능 요청 분류·우선순위와 성과 중심 로드맵, 용량·버퍼·DoR·DoD 기반 스프린트 계획·회고 및 Power × Interest 이해관계자 지도·소통 계획·RACI를 정리하고, 발상은 `brainstorming`에, 선호 질문은 `akinator`에, 외부 1차 자료 확인은 `research`에, 회의록은 `writing-for-humans`에, 대외 출시·릴리스 공지는 `marketing`에 넘깁니다. 각 스킬은 혼자서도 쓰이며 순서는 `harness-flow`가 안내합니다. |
| 개인 운영 | Claude Code·Codex 세션의 비용 감사, 보호된 호스트 동기화를 제공합니다. 호스팅 서비스가 아닙니다. |

## 권장 환경

유지하는 쇼케이스 대상은 **[mise](https://mise.jdx.dev)를 갖춘 Linux 또는 WSL2**입니다. `mise.toml`이 Node.js 24와 [rulesync](https://github.com/dyoshikawa/rulesync)의 버전을 고정하며, 모든 스크립트는 그 Node로 실행합니다. Python 3는 비용 감사 분석기와 스킬 수집기를 실행합니다. T3 Code, Claude Code, Codex CLI, AGY의 설치·인증은 별도로 준비합니다. 네이티브 Windows와 macOS는 유지하는 설치 대상이 아닙니다. 앞으로 나올 에이전트 CLI, Node, rulesync 버전의 호환성은 검토 없이 가정하지 않습니다.

```bash
git clone https://github.com/huketo/harness.git
cd harness
mise trust && mise install
mise run plan
```

[설치 안내](docs/guides/installation.md), 소스, 워크스테이션 변경 계획을 검토한 뒤 진행합니다.

```bash
mise run install
```

**설치는 워크스테이션을 변경합니다.** 공유 스킬과 Codex 실행 정책 파일을 연결하고, 링크로 바꿀 기존 파일은 먼저 백업합니다. rulesync로 Claude Code와 AGY 설정 파일에 자격증명 읽기 거부 규칙을 합치되, 기존 설정은 하나도 지우지 않습니다. Claude Code와 AGY가 `PATH`에 있으면 `hstack` 플러그인을 설치하며, Claude Code는 이 저장소의 마켓플레이스에서 자동 업데이트로 받습니다. 다른 곳을 가리키거나 예상과 다른 항목은 충돌로 남기고 제거하지 않습니다. `mise run plan`은 아무것도 바꾸지 않고 계획만 보여 줍니다. 체크아웃이 그대로이면 설치를 다시 실행해도 바뀌는 것이 없습니다. 현재 스킬을 불러오도록 설치 후 새 에이전트 세션을 엽니다. 설치기는 AGY 설정과 T3 예약 작업을 복원하지 않습니다.

공유 워크스테이션에서는 `node scripts/install.ts --skills-only --apply`로 스킬만 연결하고 도구 설정은 유지할 수 있습니다. 체크아웃 경로를 고정하고 `mise run update`를 실행하면 깨끗한 `main`을 fast-forward한 뒤 다시 설치합니다. 설치 링크에는 변경이 즉시 반영되므로 먼저 업데이트를 검토합니다. [설치와 갱신 경계](docs/guides/installation.md)를 참고하세요.

스킬과 설정 변경 없이 머지 가드와 읽기 전용 리뷰어만 Claude Code에 넣으려면, Claude Code에서 이 저장소의 마켓플레이스로 플러그인을 설치합니다: `/plugin install hstack --marketplace huketo/harness`.

## 일상적인 사용

에이전트는 T3 Code 스레드로 실행합니다. 스레드에서 `t3-orchestrate`는 독립 작업을 워크트리 자식에게 나누고, `review-loop`와 `council`은 다른 모델 계열의 읽기 전용 리뷰를 실행하며, MR 스킬(`file-mr`, `babysit-mr`, `takeover`, `modernize`)은 GitLab MR과 GitHub PR을 처리합니다. 질문과 승인은 [사람 개입 규칙](docs/agents/hitl.md)에 따라 스레드에서 주고받습니다.

사람이 지켜보거나 직접 입력해야 하는 터미널 작업은 `t3-terminal`로 보냅니다. 자신의 터미널에서 `herdr`를 실행해 그 화면에 붙으면 진행을 확인하거나 직접 입력할 수 있습니다. 짧은 조회·빌드·테스트와 백그라운드 프로세스는 평소 도구로 실행합니다.

모델을 호출하지 않고 T3 밖에서 쓰는 Codex 리뷰어의 경계를 확인합니다.

```bash
node codex/review.ts --cwd <worktree> --inspect-tools
```

[상세 사용법과 상태 경계](docs/guides/usage.md)를 참고하세요. 날짜가 있는 측정값은 [FACTS](docs/FACTS.md)에, 과금 근거는 [PRICING](docs/PRICING.md)에 있으며, 둘 다 관측일 뿐 성능 보장이 아닙니다.

## 설정과 안전 경계

- **자산별 정본 하나:** 사람이 관리하는 자산은 심링크하고, 도구가 관리하는 상태는 해당 도구에 둡니다. 배포된 스냅샷은 검토용 예시이며 호스트 백업이나 복원 지침이 아닙니다.
- **자격증명은 로컬에 유지:** API 키, OAuth 상태, 비공개 캘린더 URL, 메신저 토큰, 세션 로그, 보고서 입력은 버전 관리 밖에 둡니다. `.gitignore`는 비밀 탐지기가 아니며 과거 이력을 지우지 않습니다.
- **외부 영향 검토:** T3 예약 작업 활성화, 메시지 전송, 플러그인 업데이트, 원격 쓰기, 머지, Git 게시는 유지관리자가 의도적으로 실행해야 합니다. 머지 가드는 실수로 머지하는 것을 막는 장치이지 권한 체계가 아닙니다. 배포된 스냅샷을 그대로 활성화하지 않습니다.
- **샌드박스가 아님:** 권한 정책과 파일 도구 deny 규칙은 임의 셸 접근을 격리하지 않습니다. 허용적인 워크스테이션 설정은 개인의 위험 선택이지 보안 기본값이 아닙니다.
- **링크는 즉시 반영:** 이 체크아웃을 수정하거나 갱신하면 설치된 자산도 바로 바뀝니다. 자동 제거기는 없으며, 링크 제거만으로 되돌릴 수 없는 변경은 [수동 복원 범위](docs/guides/installation.md#updating-and-undoing)에 설명합니다.

## 디렉터리 안내

| 경로 | 역할 |
| --- | --- |
| [`skills/`](skills/) | 개인 스킬과 원저작자 고지를 유지한 편입 스킬. |
| [`plugin/`](plugin/) | Claude Code·AGY용 `hstack` 플러그인. 머지 가드, 읽기 전용 리뷰어 agent, 공통 규칙(`plugin/rules/common.md`)과 AGY 규칙, 빌더, 플러그인 설치기. 저장소 루트가 이 플러그인의 마켓플레이스입니다. |
| [`scripts/`](scripts/), [`.rulesync/`](.rulesync/) | `mise run` 뒤의 설치기·업데이트·rulesync 래퍼와, 이들이 적용하는 자격증명 거부 규칙. |
| [`codex/`](codex/) | 읽기 전용 Codex 리뷰어와 머지 전에 승인을 묻게 하는 Codex 실행 정책. |
| [`t3/`](t3/) | T3 Code 예약 작업 가드와 보호된 호스트 동기화. 배포한 작업 목록은 비어 있습니다. |
| [`agy/`](agy/) | AGY 예시 설정 스냅샷. |
| [`third-party/`](third-party/) | 외부 자산 출처, 잠금 사본, 패치. |
| [`docs/`](docs/index.md) | 설치, 사용법, 소유권, 근거, 유지관리 지침. |
| [`archived/`](archived/) | 은퇴한 소스(Herdr 에이전트 런타임, OMP, 벤치마크 러너)의 동결 보관본. 설치·실행·테스트 대상이 아닙니다. |
| `var/` | 무시되는 로컬 보고서와 생성 상태. `.gitkeep`만 추적합니다. |

## 라이선스, 재사용, 유지관리

Harness는 [MIT 라이선스](LICENSE)로 배포합니다. 서드파티와 편입 구성요소의 저작권 고지와 라이선스 조건은 그대로 적용되며, [adopted-skills.json](third-party/adopted-skills.json)에 출처를 기록합니다.

이 저장소는 소유자만 유지하는 개인 쇼케이스입니다. 버그 제보, 기능 요청, pull request를 포함한 기여, 지원 요청, 취약점 제보를 받지 않습니다. MIT 라이선스에 따라 fork·수정·재배포할 수 있지만 유지관리 서비스나 답변은 제공하지 않습니다. 전체 정책은 [CONTRIBUTING.md](CONTRIBUTING.md)를 확인하세요.

코딩 에이전트는 [AGENTS.md](AGENTS.md)를 진입점으로 사용합니다. 언어 전환, 기능 개요, 빠른 시작, 상세 문서 연결 구성은 [oh-my-hermes](https://github.com/rlaope/oh-my-hermes)의 구조를 참고했습니다. 브랜드·그림·구현·제품 주장은 복사하지 않았습니다.
