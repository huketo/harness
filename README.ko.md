# Harness

[English](README.md) · [한국어](README.ko.md)

[T3 Code](https://github.com/pingdotgg/t3code) 워크스테이션의 코딩 에이전트 설정을 버전 관리합니다. Claude Code, Codex CLI, Antigravity CLI(`agy`)가 함께 쓰는 공유 스킬과 머지 가드, 자격 증명 보호 규칙을 담고 있습니다.

> [!WARNING]
> 한 사람의 워크스테이션 설정을 쇼케이스로 공개한 저장소입니다. 설치하면 에이전트 설정 디렉터리에 링크를 만들고, 설정 파일에 권한 규칙을 병합합니다. `mise run install`을 실행하기 전에 `mise run plan`의 출력과 [설치 안내서](docs/guides/installation.md)를 먼저 확인하세요.

![빈 홈 디렉터리를 대상으로 mise run plan을 실행하고 스킬별 링크 줄을 거른 터미널. 만들 디렉터리, Codex 규칙, 플러그인 설치를 나열하고 아무것도 쓰지 않습니다](docs/media/plan.gif)

## 설치

Linux 또는 WSL2와 [mise](https://mise.jdx.dev)가 필요합니다. T3 Code, Claude Code, Codex CLI, `agy`는 따로 설치하고 로그인해 두어야 합니다.

```bash
git clone https://github.com/huketo/harness.git
cd harness
mise trust && mise install
mise run plan      # 바꿀 내용을 출력하고, 아무것도 쓰지 않습니다
```

계획을 읽은 뒤에 적용합니다.

```bash
mise run install
```

바뀐 것이 없는 체크아웃에서 다시 설치하면 아무것도 바뀌지 않습니다. 설치한 뒤에는 에이전트 세션을 새로 시작하세요. 일부만 설치하려면 다음 명령을 씁니다.

- 스킬만 설치: `node scripts/install.ts --skills-only --apply`
- Claude Code에 `hstack` 플러그인(머지 가드와 읽기 전용 리뷰어)만 설치: `claude plugin install hstack --marketplace huketo/harness`

링크는 체크아웃과 실시간으로 연결되며, 제거 도구는 없습니다. 권한 규칙은 샌드박스가 아닙니다. 업데이트, 충돌, 수동 되돌리기는 [설치 안내서](docs/guides/installation.md)에서 다룹니다.

## 구성

설치기는 이 체크아웃의 파일을 각 에이전트의 설정 디렉터리에 링크합니다. 따라서 체크아웃을 고치면 에이전트가 읽는 내용도 곧바로 바뀝니다.

```mermaid
flowchart LR
  skills["skills/"] --> shared["~/.agents/skills"]
  shared --> codex["Codex CLI"]
  shared --> claude["Claude Code<br/>~/.claude/skills"]
  shared --> agy["agy<br/>~/.gemini/config/skills"]
  rules["codex/harness.rules<br/>plugin/rules/common.md"] --> codex
  deny[".rulesync/"] -- "deny 규칙 병합" --> settings["Claude Code와 agy 설정"]
  plugin["plugin/ (hstack)"] -- "머지 가드, 리뷰어 에이전트" --> claude
  plugin --> agy
```

## 사용

에이전트는 T3 Code 스레드로 실행합니다. 주요 진입점은 다음과 같습니다.

| 작업 | 스킬 |
| --- | --- |
| T3에서 작업을 나누고 검토하고 넘기기 | [`t3-orchestrate`](skills/t3-orchestrate/), [`review-loop`](skills/review-loop/), [`council`](skills/council/), [`t3-handoff`](skills/t3-handoff/) |
| GitLab MR과 GitHub PR | [`file-mr`](skills/file-mr/), [`babysit-mr`](skills/babysit-mr/), [`takeover`](skills/takeover/), [`full-send`](skills/full-send/), [`full-stop`](skills/full-stop/) |
| 반복된 실수를 검사로 바꾸기 | [`correct`](skills/correct/), [`codebase-design`](skills/codebase-design/), [`verify-init`](skills/verify-init/), [`formal-verify`](skills/formal-verify/) |
| 무엇을 만들지 정하기 | [`brainstorming`](skills/brainstorming/), [`akinator`](skills/akinator/), [`pm`](skills/pm/), [`prototype`](skills/prototype/) |
| 인터페이스, 문서, 그림 | [`awesome-interface`](skills/awesome-interface/), [`writing-for-humans`](skills/writing-for-humans/), [`diagram-design`](skills/diagram-design/), [`make-readme`](skills/make-readme/), [`make-video`](skills/make-video/), [`yt-research`](skills/yt-research/) |

모든 스킬은 [`skills/`](skills/) 아래의 디렉터리입니다. [`harness-flow`](skills/harness-flow/)는 저장소를 읽고 다음에 쓸 스킬을 알려 줍니다. 각 작업 흐름은 [상세 사용법](docs/guides/usage.md)에, 나머지 문서는 [문서 안내](docs/index.md)에 있습니다.

## 저장소 구조

| 경로 | 내용 |
| --- | --- |
| [`skills/`](skills/) | 저장소가 소유한 스킬과 편입한 스킬 |
| [`plugin/`](plugin/) | Claude Code와 `agy`용 `hstack` 플러그인. 저장소 루트가 마켓플레이스입니다 |
| [`scripts/`](scripts/) | `mise run`이 실행하는 설치기, 업데이트 도구, 저장소 검사 |
| [`codex/`](codex/) | 읽기 전용 Codex 리뷰어와 execpolicy 규칙 |
| [`t3/`](t3/) | T3 Code 예약 작업의 가드와 보호된 호스트 동기화 |
| [`archived/`](archived/) | 은퇴한 소스. 어떤 설치나 실행도 이 소스를 쓰지 않습니다 |

## 라이선스

저장소가 직접 작성한 코드와 스킬은 [MIT](LICENSE)입니다. 편입한 구성 요소는 각자의 고지를 유지하며, 모든 스킬의 전체 출처 기록은 [adopted-skills.json](third-party/adopted-skills.json)에 있습니다. 이 저장소에 포함된 라이선스 종류는 다음과 같습니다.

- **MIT**: 루트 저장소([LICENSE](LICENSE))와 대부분의 편입 스킬 및 패치. 각 스킬 디렉터리에 개별 `LICENSE*` 파일을 유지합니다.
- **BSD-3-Clause**: [`awesome-interface`](skills/awesome-interface/)의 UX 라이팅 원칙([toss/apps-in-toss-harness](https://github.com/toss/apps-in-toss-harness) 개작, [고지](skills/awesome-interface/LICENSE.toss-apps-in-toss-harness)).
- **CC-BY-4.0**: [`awesome-interface`](skills/awesome-interface/)의 AI 슬롭 정리 절차와 CJK 타이포그래피 규칙([heydamir/unslop](https://github.com/heydamir/unslop), Damir Sokolovsky `@heydamir` 개작, [고지](skills/awesome-interface/LICENSE.unslop)).
- **CC0-1.0**: [`diagram-design`](skills/diagram-design/)에 포함된 브랜드 아이콘 경로([simple-icons/simple-icons](https://github.com/simple-icons/simple-icons) 재배포, [`references/primitive-icons.md`](skills/diagram-design/references/primitive-icons.md) 참고).
- **OFL-1.1** (재배포하지 않음): [`awesome-slides`](skills/awesome-slides/)가 빌드 시 내려받는 한글 폰트에 각 폰트의 OFL-1.1 약관이 적용됩니다.

이 저장소는 이슈, 풀 리퀘스트, 지원 요청을 받지 않습니다. 해당 라이선스에 따라 포크해서 쓸 수 있습니다. 자세한 정책은 [CONTRIBUTING.md](CONTRIBUTING.md)에 있습니다.

코딩 에이전트는 [AGENTS.md](AGENTS.md)에서 시작합니다. 언어 전환과 빠른 시작의 배치는 [oh-my-hermes](https://github.com/rlaope/oh-my-hermes)의 구조를 참고했습니다.
