# 레포 설계와 소유권 경계

## 관리 원칙

이 레포는 사람이 작성하고 검토하는 선언적 자산을 소유합니다. 실행 중인 도구가 자체적으로 갱신하는 상태는 직접 소유하지 않습니다. 판단 기준은 파일을 누가 쓰는지와 도구가 파일을 통째로 교체할 수 있는지입니다.

- 사람이 작성하는 개인 스킬과 Codex 실행 정책(`codex/harness.rules`)은 레포 파일을 정본으로 삼고 사용자 설정 경로에는 심링크합니다. 체크아웃 변경이 설치된 자산에 즉시 보이는 방식입니다.
- `~/.agents/.skill-lock.json`은 스킬 설치 관리자가 갱신합니다. `third-party/skills.lock.json`은 공개 의존성 핀의 비교 사본이며 실제 잠금 파일을 대체하지 않습니다.
- `agy/settings.snapshot.json`은 공개 가능한 개인 정책 예시입니다. live 설정을 복원하지 않고, trusted workspace·개인 경로·자격증명을 담지 않습니다.
- Claude Code와 AGY용 `hstack` 플러그인은 `plugin/`이 정본입니다. 저장소 루트의 `.claude-plugin/marketplace.json`이 `plugin/`을 가리키므로 Claude Code는 GitHub 마켓플레이스에서 이 디렉터리를 그대로 받고, 생성 파일(`plugin/.claude-plugin/plugin.json`, `plugin/hooks/hooks.json`)만 `plugin/build.mjs`가 만들어 추적합니다. AGY는 `agy plugin install`로 빌드 사본을 복사합니다. 릴리스 절차는 [plugin-release](guides/plugin-release.md)가 소유합니다.
- 두 CLI의 설정 파일(Claude Code 설정 디렉터리의 `settings.json`, `~/.gemini/antigravity-cli/settings.json`)은 도구 소유입니다. `scripts/safe-generate.ts`는 `.rulesync/permissions.jsonc`의 거부 규칙을 rulesync로 생성하되, 기존 항목을 하나도 지우지 않는 경우에만 반영합니다. 설정 디렉터리 경로는 `CLAUDE_CONFIG_DIR`을 따릅니다.
- T3 Code 예약 작업의 실제 상태는 T3 상태 DB가 소유합니다. `t3/scheduled/jobs.json`은 가드가 읽는 작업 정의이며 공개본에서는 빈 목록입니다. 가드의 실행 기록은 `${XDG_STATE_HOME:-~/.local/state}/harness-t3-jobs/`에 둡니다.
- `full-send` 허용 목록(`${XDG_CONFIG_HOME:-~/.config}/harness/full-send-repos`)은 사람이 쓰는 사용자 설정입니다. 저장소는 이 파일을 만들거나 배포하지 않습니다.

`mise run install`(`scripts/install.ts`)은 이 경계를 자동화합니다. 일반 파일을 심링크로 바꾸기 전에 `<경로>.bak`을 만들고, 이미 정확한 심링크가 있으면 유지합니다. 레포 밖을 가리키는 심링크나 심링크가 아닌 기존 스킬은 다른 소유자의 자산으로 보아 건너뛰고 충돌을 보고합니다.

## 디렉터리와 문서

| 경로 | 소유·성격 |
| --- | --- |
| `t3/scheduled/host-sync.mjs`, `host-sync.test.mjs` | 허용 목록 기반 동기화 guard와 임시 Git 저장소 회귀 테스트 |
| `t3/scheduled/guard.mjs`, `guard.test.mjs`, `jobs.json` | T3 예약 작업에 없는 시간 초과·일일 실행 횟수·연속 실패 중지·월간 실행일을 강제하는 가드와 회귀 테스트. `jobs.json`은 빈 공개 배포 상태 |
| `plugin/` | Claude Code·AGY용 `hstack` 플러그인의 단일 정본(머지 가드 훅, 읽기 전용 리뷰어 agent, 세 에이전트가 받는 공통 규칙, AGY 규칙), 생성 파일 빌더 `build.mjs`, 플러그인 설치 계획기 `install.mjs`. 배포 형태의 결정은 [AGENT-CONFIG](AGENT-CONFIG.md)가 소유 |
| `scripts/install.ts`, `links.ts`, `safe-generate.ts`, `update.ts` | `mise run plan`·`install`·`update`의 구현. 링크 계획, rulesync 래퍼, fast-forward 업데이트와 각 테스트 |
| `.rulesync/` | rulesync 입력. 현재는 Claude Code·AGY 자격 증명 읽기 거부 규칙(`permissions.jsonc`)만 둠 |
| `.claude-plugin/marketplace.json` | 저장소 루트를 `hstack` 마켓플레이스로 만드는 목록. 플러그인 원본은 `plugin/` |
| `mise.toml`, `package.json`, `tsconfig.json`, `.changeset/`, `.github/workflows/` | 도구 버전과 진입점, 버전의 단일 원천, 타입 검사 설정, 대기 중인 릴리스 노트, CI·릴리스 워크플로 |
| `docs/adr/` | 되돌리기 어려운 구조 결정 기록 |
| `codex/` | T3 밖에서 쓰는 읽기 전용 Codex 리뷰어 `review.ts`와 테스트, `~/.codex/rules/harness.rules`로 연결하는 실행 정책(머지 명령은 사람의 승인) |
| `skills/` | 이 레포가 소유하는 개인 스킬과 고지를 유지한 편입 스킬 |
| `agy/` | Antigravity CLI 설정의 공개 예시 스냅샷(`settings.snapshot.json`) |
| `third-party/` | 공개 관리형 자산의 핀·패치와 직접 편입한 자산의 출처 |
| `archived/` | 은퇴한 Herdr 에이전트 런타임 통합, OMP 설정·확장, 벤치마크 러너의 동결 보관본. 아무것도 설치하거나 실행하지 않으며 새 기능을 여기에 추가하지 않음 |
| `README.md`, `README.ko.md` | 영문·한글 시작 안내. 공통 기능·조건·안전 경계를 함께 갱신 |
| `docs/index.md` | 독자와 작업별 문서 색인 |
| `docs/guides/` | 설치·사용법·소유자 운영 경계 |
| `AGENTS.md`, `docs/agents/` | 에이전트 진입점과 주제별 owner-maintenance 지침 |
| `CONTRIBUTING.md` | 외부 기여·지원·제보를 받지 않는 정책과 독립 fork 안내 |
| `docs/public-release.md` | 공개 배포의 라이선스·개인정보·의존성·이력 불변식 |
| `docs/FACTS.md` | 공개 가능한 기술 관측과 한계 |
| `docs/AGENT-CONFIG.md` | Claude Code·Codex·AGY 설정 표면, T3 도달 범위, 플러그인 배포 형태, 머지 가드와 가드레일 결정 |
| `docs/PRICING.md` | 모델 단가와 캐시·장문 구간 비용 근거 |
| `var/` | 버전 관리하지 않는 로컬 생성 산출물. `.gitkeep`만 추적 |

## harness-host-sync의 격리 경계

`harness-host-sync`는 사람이 작업 중인 checkout을 자동화가 판단해 고치지 않도록 `t3/scheduled/host-sync.mjs`의 `prepare()`와 `finalize()`에서 경계를 강제합니다. 공개본은 runtime source를 보존하지만 일정이나 자동 게시 권한을 배포하지 않습니다.

- 원본 checkout이 예상 상태가 아니면 종료합니다. 브랜치 전환, `stash`, `reset`, rebase로 자동 복구하지 않습니다.
- 실제 후보 편집은 별도 작업공간에서만 이루어지고 코드의 허용 목록 밖 변경은 거부됩니다.
- 시작과 최종 반영 전 원본·원격 상태를 다시 확인합니다. 그 사이의 변경을 자동 병합하거나 덮어쓰지 않습니다.
- 실패하거나 차단된 후보는 사람이 판단할 수 있게 격리 상태로 남깁니다. 자동 정리나 재게시 대상으로 해석하지 않습니다.
- Git 서명과 hook을 우회하지 않습니다. 실패를 감추기 위해 서명을 끄거나 index를 초기화하지 않습니다.
- 비밀 패턴 검사는 보조 장치일 뿐이므로, 공개 후보의 스냅샷과 문서는 사람이 다시 검토합니다.

이 guard는 개인 호스트 설정을 공개본으로 자동 복사하는 도구가 아닙니다. 공개 스냅샷은 최소 예시만 포함하며, 원격 게시와 기본 브랜치 반영은 별도 소유자 결정입니다. 구체적인 직접 게시 명령은 공개 운영 절차로 배포하지 않습니다.

격리된 회귀 테스트는 다음과 같이 임시 로컬 Git 저장소만 사용합니다.

```bash
mise exec -- node --test t3/scheduled/host-sync.test.mjs
```

테스트 성공은 실제 원격 게시 권한이나 host scheduler 상태를 입증하지 않습니다.

## Antigravity CLI 자산의 경계

`agy`는 `~/.gemini/config/` 아래의 rules, skills, plugins, hooks, MCP 설정을 읽습니다. Harness가 내용을 소유하는 것은 플러그인 하나와 공개 예시 스냅샷뿐입니다.

- 플러그인의 정본은 `plugin/`이며, `plugin/build.mjs`가 만든 산출물을 `plugin/install.mjs`가 `agy plugin install`로 `~/.gemini/config/plugins/hstack`에 복사합니다. AGY 1.4.7은 심링크한 플러그인 디렉터리를 건너뛰므로 저장소 디렉터리를 심링크하지 않으며, 이전 설치기가 만든 checkout 소유 심링크는 사본으로 바꿉니다([FACTS 6절](FACTS.md#6-t3-code와-에이전트-설정-표면-2026-10-26)).
- hooks와 MCP 설정은 각 설치 관리자가 쓰는 상태이므로 복사하거나 심링크하지 않습니다.
- 공유 스킬 디렉터리는 `~/.agents/skills`의 정본을 사용합니다. 기계별 절대 경로를 설정 파일에 박아 넣는 사본을 만들지 않습니다.
- 개인 instruction은 사용자가 소유한 Claude Code 설정 디렉터리의 `CLAUDE.md`가 있으면 AGY rule 슬롯에 연결합니다. 저장소의 `CLAUDE.md`와 역할이 다릅니다.
- `agy/settings.snapshot.json`은 live 파일의 정본이 아닙니다. 개인 `always-proceed` 선택을 포함하더라도 새 호스트의 안전한 기본값이나 샌드박스라고 주장하지 않습니다.

비대화형 실행에서는 작업 디렉터리, 모델, 종료 코드, 구조화 결과를 각각 확인합니다. 성공 상태만으로 도구가 의도한 작업공간을 사용했거나 외부 효과가 안전했다고 판단하지 않습니다.

## 개인 스킬의 소유권

이 레포의 `skills/`가 사용자가 직접 만들고 통제하는 스킬을 소유합니다. 정본은 `skills/<스킬-이름>/SKILL.md`이며, `mise run install`이 `~/.agents/skills/<스킬-이름>`과 Claude Code 설정 디렉터리의 `skills/<스킬-이름>`에 심링크를 만듭니다.

현재 스킬 목록은 `skills/`에서 확인합니다. `t3-orchestrate`, `t3-handoff`, `t3-terminal`, `t3-show`는 CLI 자체가 아니라 T3와 터미널·시각화 도구를 엮어 쓰는 작업 방식이므로 이 레포가 소유합니다. 은퇴한 오케스트레이션 스킬은 [`archived/skills/`](../archived/skills/)에 보관하며 설치하지 않습니다. 특정 프로젝트의 비공개 용어, endpoint, 고정 보고 양식, 사내 저장소를 전제로 하지 않습니다.

외부 도구에 종속된 스킬은 해당 공개 프로젝트와 설치 관리자가 소유합니다. `browser-skill`은 Tencent의 `bsk install-skill`이 설치하고 갱신하며 이 저장소에 사본을 두지 않습니다. `third-party/skills.lock.json`은 공개 의존성의 비교 핀만 보존하며, 설치 디렉터리 사본을 두 번째 정본으로 만들지 않습니다.

### 상류 스킬을 개인 정본으로 편입하기

직접 통제가 필요한 스킬을 편입할 때에는 상류 라이선스를 먼저 확인하고 원저작자 고지를 유지합니다. 관리형 사본과 편입 정본을 동시에 활성화하지 않습니다. 출처, 선택한 버전, 보존한 라이선스는 `third-party/adopted-skills.json`과 구성요소 옆의 고지에 기록합니다.

이후 수정은 `skills/`의 정본에서 수행합니다. `mattpocock/skills`에서 선택한 14개 가운데 11개를 정본으로 유지하고, `third-party/adopted-skills.json`의 제거 목록에 있는 나머지 13개와 편입 뒤에 제거한 3개(`removed_after_adoption`)는 설치·배포 대상에서 제외합니다. 실제 평가 출력, 임시 작업공간, 모델 응답은 `var/`에 두며 배포하지 않습니다. 스킬 비교 실행기 `scripts/skill-eval/`의 실행 산출물, 내려받은 upstream 스킬 clone, 채점 결과도 `var/skill-eval/`에 두고 버전 관리하지 않습니다.

2026-11-04에는 편입본을 상류 `mattpocock/skills` 4ae2317과 비교하고, 사용자가 수락한 변경만 옮겼습니다. 옮긴 변경은 `wizard`의 `template.sh` 버그 수정, `diagnosing-bugs`의 비밀값 가리기와 강제 실패 확인, `code-review`의 표준 문서 탐색, `tdd`의 테스트 경계별 탐지 범위 메모, `grilling`의 질문 구성 규칙, `handoff`의 임시 디렉터리 순서와 경로 보고입니다. 용어집 규약도 상류와 같이 `CONTEXT.md`·`CONTEXT-MAP.md`에서 `GLOSSARY.md`·`GLOSSARY-MAP.md`로 바꾸었으며, 예전 이름만 있는 저장소에서는 그 파일을 같은 문서로 읽습니다. 제거했던 `setup-matt-pocock-skills`의 역할은 하네스 전용 `repo-init`이 맡습니다. 이 스킬은 사용자가 직접 호출할 때만 실행되며, 하네스 스킬이 읽는 `AGENTS.md`, `docs/agents/`, 이슈 트래커 문서, 용어집, ADR 위치를 대상 저장소에 만듭니다. 상류는 2026-09-24에 `resolving-merge-conflicts`를 삭제했지만, 하네스는 이 스킬을 계속 유지합니다. 스킬별 상류 커밋과 입력 해시는 `third-party/adopted-skills.json`에 기록되어 있습니다.

2026-12-02에는 `grilling`을 제거하고 하네스 전용 `akinator`와 `brainstorming`을 추가했습니다. `prototype`은 제품을 가정한 시제품을 만드는 절차로 한국어로 다시 썼으며, 상류의 로직 데모와 화면 변형 전환기는 남기지 않았습니다. 원저작자 고지는 `skills/prototype/LICENSE`에 유지합니다.

2026-12-15에는 `wizard`를 제거했습니다. 사람이 bash 스크립트를 따라 수작업 단계를 밟도록 안내하는 방식은 AI 네이티브 작업 방식과 맞지 않기 때문입니다. 에이전트는 스스로 할 수 있는 단계를 직접 수행하고, 사람만 할 수 있는 단계는 사람에게 직접 묻습니다. 대체 스킬은 두지 않았습니다.

`awesome-interface`는 Jakub Krehel의 MIT 스킬을 재구성한 단일 진입점입니다. 여섯 전문 영역과 리뷰·변경 리뷰·스트레스·대안·설명 절차는 내부 참조 문서로 유지합니다. `third-party/adopted-skills.json`의 최상위 출처·날짜는 최초 편입 묶음의 기록이며, 이 스킬은 개별 항목의 출처·revision·입력 해시·로컬 변경 기록을 사용합니다. 라이선스가 확인되지 않은 `oklch-skill`의 고유 콘텐츠는 포함하지 않았습니다.

2026-09-15에는 [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill)의 MIT 자료를 선별 편입했습니다. `awesome-interface`에는 시각 방향·보존형 리디자인 참조만 추가하고, `image-to-code`·`imagegen`·`design-md`를 별도 진입점으로 둡니다. 이미지 생성의 웹·모바일·브랜드 분기는 일반 참조 문서이며 추가 등록하지 않습니다. theme/output/stitch 이름의 스킬이나 필수 생성 파이프라인은 도입하지 않습니다. 각 항목의 고정 revision과 입력 해시는 `third-party/adopted-skills.json`이 소유하고, 기존 UI 라이선스와 새 `LICENSE.taste-skill` 고지를 함께 유지합니다. 새 스킬은 각 디렉터리의 `LICENSE`를 사용합니다.

2026-09-16에는 [emilkowalski/skills](https://github.com/emilkowalski/skills/tree/85e8e2363b713506e1d5b6e07a0eb2da66be1bc3)의 MIT 자료 중 웹 모션·애니메이션·제스처 지침만 `awesome-interface`에 선별 편입했습니다. 일반 모션은 `references/ui.md`, 드래그·스와이프·관성·스냅은 필요할 때만 읽는 `references/gestures.md`가 다룹니다. React·Motion·Base UI를 필수로 삼지 않으며 기존 의존성과 컴포넌트 API를 우선합니다. 별도 스킬, 모바일 웹 초기 설정, 네이티브 API, 감사·프로토타입 절차는 추가하지 않았습니다. 입력 revision·해시는 `third-party/adopted-skills.json`, 원저작자의 MIT 고지는 `LICENSE.emilkowalski`에 보존합니다.

2026-11-04에는 첫 비교 평가(`skills/awesome-interface/evals/compare/`)에서 `awesome-interface`가 1위를 놓친 사례의 판정 근거를 반영했습니다. 같은 [emilkowalski/skills](https://github.com/emilkowalski/skills/tree/f1090bec277140d02ed202440185ad9d02ac1490)의 `break-ui` 최악 데이터 목록을 `references/worst-case-data.md`로, `mobile-native` 증상 표를 필요할 때만 읽는 `references/mobile-web.md`로 다시 썼습니다. 그래서 2026-09-16에 제외했던 모바일 웹 대응도 이제 조건부 참조로 포함합니다. 스트레스 시험은 시험 자료를 운영 경로 밖에 재현 근거로 남기고, 깨진 곳마다 수정 방향을 제안합니다. 데이터 전환 UI, 고정 초기 설정 코드, React Native 지침은 가져오지 않았습니다. 입력 revision·해시는 `third-party/adopted-skills.json`, 원저작자 고지는 기존 `LICENSE.emilkowalski`에 있습니다.

2026-11-18에는 같은 [emilkowalski/skills](https://github.com/emilkowalski/skills/tree/64eb3deb9a5fbfa041faf783e0bc3fd635872e9c)의 MIT 자료를 다시 비교해 반영했습니다. `choreograph`는 여러 요소가 한 사건에 함께 움직일 때의 역할, 짝 관계, 중단 처리를 다루는 조건부 참조 `references/choreography.md`로 다시 썼습니다. `gestures`에서는 연결된 값, 들어온 축으로 닫기, 드래그를 놓을 때만 쓰는 overshoot를 `references/gestures.md`에 더했습니다. 증상 이름으로 소유 문서를 찾게 하는 `references/playbook.md`와 `references/ui.md`의 Imagery 절은 하네스가 직접 작성했으며, playbook 레시피 가운데 히어로 등장만 상류의 CSS stagger를 옮겼습니다. 상류의 300ms 상한과 균일 stagger 금지는 필수 규칙이 아니라 프로젝트 토큰 아래의 출발점으로 바꿨고, `ask-emil` 라우터, Vaul 곡선, Motion drag prop, `useMeasure`·`useAnimate` 레시피는 가져오지 않았습니다. 같은 커밋의 `learn-taste`는 별도 스킬이 아니라 `design-md`의 교정 학습 모드(`references/corrections.md`)로 편입했습니다. 이 모드는 사용자가 명시적으로 요청할 때만 동작하며, 규칙을 제안한 뒤 승인받은 항목만 씁니다. 입력 revision·해시는 `third-party/adopted-skills.json`, 원저작자 고지는 `skills/awesome-interface/LICENSE.emilkowalski`와 `skills/design-md/LICENSE.emilkowalski`에 있습니다.

2026-12-22에는 같은 [emilkowalski/skills](https://github.com/emilkowalski/skills/tree/82d613b20ae1ef6e8c1951232d8f8edabf784f95)의 `ui-research`를 별도 스킬이 아니라 `awesome-interface`의 읽기 전용 조사 모드(`references/ui-research.md`)로 다시 썼습니다. 계정 없이 조작할 수 있는 참고 대상을 둘 이상 넣고, 저장소에 기록이 없는 사용 빈도는 가정으로 표시하며, 브라우저는 로그인하지 않은 새 세션으로 프로젝트 밖에서 실행합니다. 고정 첫 응답, 인계 프롬프트, `/prototype` 연결은 가져오지 않았습니다. 입력 revision·해시는 `third-party/adopted-skills.json`, 원저작자 고지는 기존 `LICENSE.emilkowalski`에 있습니다.

2026-10-21에는 [toss/apps-in-toss-harness](https://github.com/toss/apps-in-toss-harness/tree/255b636812d8b3a9b048d0a700644b9cbd8532c4)의 BSD-3-Clause `ux-writing` 원칙 일부를 `awesome-interface`의 `references/writing.md`에 다시 써서 넣었습니다. 압박 없는 선택 안내, 문장당 주장 하나와 조건 항목 분리, 화면당 언어 하나, 문구를 줄일 때의 사실 대조를 다룹니다. 별도 스킬, `/ait:` 명령, `design` G6 연계, docs MCP 조회, 적용 전 필수 승인 단계, 상류 before/after 예시는 가져오지 않았습니다. 입력 revision·해시는 `third-party/adopted-skills.json`, 원저작자 고지는 `LICENSE.toss-apps-in-toss-harness`에 보존합니다.

같은 날 `writing-for-humans`에 한국어·영어·일본어 스타일 레퍼런스(`references/style-ko.md`, `style-en.md`, `style-ja.md`)를 추가했습니다. 이 파일들은 SNS·블로그 산문과 기술 문서를 다루며 `writing-for-humans`와 `marketing`의 SNS·카피 참조가 읽습니다. 화면 문구의 언어별 규칙은 `awesome-interface`의 `references/writing.md`에 둡니다. [blader/humanizer](https://github.com/blader/humanizer), [choconyam/humanizer-ko](https://github.com/choconyam/humanizer-ko), [nanaism/yomiyasu](https://github.com/nanaism/yomiyasu)의 MIT 자료에서 규칙만 골라 다시 썼고, 스크립트·설치 절차·어휘 목록은 가져오지 않았습니다. 입력 revision·해시는 `third-party/adopted-skills.json`, 원저작자 고지는 `skills/writing-for-humans/LICENSE.humanizer`, `LICENSE.humanizer-ko`, `LICENSE.yomiyasu`에 보존합니다. 비교 평가 사례는 각 스킬의 `evals/evals.json`에 있습니다.

`imagegen`의 독립 로고 분기는 워드마크·심벌·마스코트·조합형·엠블럼을 다룹니다. [s1dashu/ip-as-logo-skill](https://github.com/s1dashu/ip-as-logo-skill)의 조형 지침은 선택형 `references/logo/rounded-ip.md`에만 수용했고 `LICENSE.ip-as-logo`에 원저작자의 MIT 고지를 보존합니다. 고정 revision·입력 해시·로컬 변경은 같은 provenance 기록에 추가합니다. 별도 로고 스킬이나 상류의 고정 배치·무검수 생성 절차는 설치하지 않습니다.

2026-11-20에는 [arla6ka/design.how](https://github.com/arla6ka/design.how/tree/1ce5304466db2ba47a7a7524603e86df77c702bd)의 MIT 자료를 편입했습니다. `make-font`와 `make-logo`는 상류 트리를 수정 없이 가져온 뒤 고친 하네스 소유 포크이며, 상류에는 기여하지 않습니다. `make-font`는 사람이 승인한 OFL-1.1 가변 폰트 하나만 기반으로 삼고, 그 폰트와 라이선스 파일의 sha256을 승인 문장에 묶어 모든 단계에서 확인합니다. 한글 기반은 `scripts/bases.json`에 고정한 Noto Sans KR 하나입니다. Pretendard는 `OFL.txt` 머리말 형식이 검사를 통과하지 못하므로 측정용 참고로만 씁니다. `make-logo`는 사람이 권리를 진술한 파일만 트레이싱하고, 참고 로고는 비례 측정과 거리 검사에만 씁니다. 로고 북의 표지와 목업에는 Openverse에서 받은 CC0·퍼블릭 도메인·CC BY 사진을 출처 표기와 함께 넣습니다. 그 밖의 디자인 자산은 네 묶음으로 나누어 다시 써서 들였습니다. 화면 캡처·픽셀 비교 스크립트와 UI 리뷰 규칙은 `awesome-interface`에, 토큰 대응 보고·컴포넌트 문서 형식·`oklch.mjs`는 `design-md`에, 여러 에이전트를 오래 돌릴 때의 대기 한도·권한 거부·호스트 부하 규칙은 `t3-orchestrate`의 `references/operations.md`에 들어갔습니다. `scripts/skill-eval/`의 설명 라우팅 검사(`mise run skill-route`)는 상류 `evals/triggers.json`과 같은 `should_fire`·`should_not_fire` 사례 형식을 쓰며, 사례 문장은 새로 썼습니다. `build-design-system`(후속 작업에서 다시 검토), `migrate-design-system`, `design-system-boss`, `make-motion`, `systems/`의 디자인 시스템 네 개, `vault/`는 들이지 않았습니다. 고정 revision·입력 해시·로컬 변경은 `third-party/adopted-skills.json`, 원저작자 고지는 각 스킬의 `LICENSE.design-how`에 있습니다.

2026-10-26에는 [t3dotgg/tstack](https://github.com/t3dotgg/tstack/tree/7de017b3fc9d50c03cf3ecb98fb71e0ca65a78bd)의 MIT 스킬 가운데 PR 수명주기와 작업 모드를 한국어로 다시 써서 편입했습니다. `file-pr`·`babysit-pr`·`leaving-pr-comments`·`takeover`·`modernize`는 GitLab MR과 GitHub PR을 함께 다루는 `file-mr`·`babysit-mr`·`leaving-mr-comments`·`takeover`·`modernize`가 되었고, `babysit-mr`의 `scripts/mr-wait`는 상류 `pr-wait`에 GitLab 백엔드를 더했습니다. `full-send`·`full-stop`은 사용자 호출 작업 모드이며, 머지는 사람이 쓴 허용 목록의 저장소에서만 합니다. `sol-loop`은 기존 오케스트레이션 리뷰 기준과 합쳐 `review-loop`이 되었고, 위험 등급 스크립트(`review-tier.sh`, `review-escalate.sh`, `review-tiers.tsv`)와 리뷰 기준은 당시 오케스트레이션 스킬에서 `review-loop`으로 옮겼으며 지금은 `t3-orchestrate`가 이를 씁니다. `council`은 계열별 플래그십 셋의 읽기 전용 교차 검토입니다. 특정 리뷰 봇에 묶인 처리는 "저장소에 그 봇을 소비하는 스킬이 있으면 그 스킬에 넘긴다"는 일반 규칙으로 바꿨습니다. 고정 revision·입력 해시·로컬 변경은 `third-party/adopted-skills.json`, 원저작자 고지는 각 스킬의 `LICENSE` 또는 `LICENSE.tstack`에 있습니다. `t3-orchestrate`는 tstack 자료를 쓰지 않은 하네스 소유 스킬입니다.

`git-commit`은 [github/awesome-copilot](https://github.com/github/awesome-copilot/tree/7568a482ce2df38f8965ab5336a3220db796a4ba)의 MIT 스킬을 2026-09-09에 편입했습니다. 본문은 그대로 두고 description만 트리거 조건으로 줄였습니다. 같은 날 `daily-report`, `code-review`, `diagnosing-bugs`, `tdd`, `writing-for-agents`의 description도 줄였습니다. description은 시스템 프롬프트에 항상 실리는 유일한 부분이므로 절차 설명은 본문에 두고, 이웃 스킬과 겹치는 트리거는 한쪽에만 둡니다. 근거는 `docs/FACTS.md` 5절에 있습니다.

2026-09-28에는 [openclaw/openclaw](https://github.com/openclaw/openclaw/tree/80930af448ebabc84174146b56bc106d37fab3b4/.agents/skills/test-audit)의 MIT `test-audit`을 범용 스킬로 편입했습니다. 이 스킬은 기존 테스트의 감사·정리와 테스트 전용 production seam 제거를 소유하며, 대상 프로젝트의 runner·gate·게시 흐름은 그 프로젝트의 지침·CI·매니페스트에서 찾습니다. 새 테스트의 작성 게이트는 트리거가 겹치지 않도록 `tdd`로 옮겼고, 두 스킬이 함께 쓰는 정크 패턴 목록은 `skills/test-audit/patterns.md` 한 곳에 둡니다. `tdd`는 `test-audit`이 설치되지 않아도 동작합니다. 판단 평가는 `skills/test-audit/evals/evals.json`에 있습니다.

같은 날 [unicodef1wn/lauren-poteto-rules](https://github.com/unicodef1wn/lauren-poteto-rules/tree/a6f818e107855df5603c8f36f626de4b1125e5b7)의 MIT 원칙 가운데 반복 교정을 설계·기계 검사·규칙·스킬 순의 제약으로 바꾸는 기준과 지침 변경의 평가 절차를 `writing-for-agents`에, 검증된 재현 경로 기록과 기계적 재발 방지 검토를 `diagnosing-bugs`에 다시 써서 넣었습니다. 나머지 원칙은 기존 지침과 겹치고 description이 이웃 스킬의 트리거와 충돌하므로 스킬 전체는 편입하지 않았습니다. 두 출처의 고정 revision·입력 해시·로컬 변경은 `third-party/adopted-skills.json`, 원저작자 고지는 `skills/test-audit/LICENSE`, `skills/tdd/LICENSE.openclaw`, 각 스킬의 `LICENSE.lauren-poteto-rules`에 있습니다.

2026-11-18에는 [cursor/plugins](https://github.com/cursor/plugins/tree/93b916d4a1e806507e22f4716b352fa91f2b227e/pstack)의 MIT `pstack` 스킬 일부를 한국어로 다시 써서 편입했습니다. 목적은 에이전트를 교정한 내용을 지침 문장이 아니라 저장소의 구조와 검사로 옮기는 것입니다. `correct`는 두 번 반복된 실수를 구조·타입·린트·테스트 순으로 막고 `AGENTS.md`의 규칙·강제 장치 표를 유지합니다. `verify-init`은 저장소 전용 검증 스킬과 기능 지도를 만들고, `formal-verify`는 속성 하나를 모델 검사나 속성 기반 테스트로 검증합니다. `codebase-design`은 `pstack`의 `architect`를 참고해 스케치 절차로 다시 썼고, `domain-modeling`은 용어집과 ADR의 형식만 소유하도록 줄였습니다. `improve-codebase-architecture`는 저장소에 남는 산출물이 없어서 제거했으며 그 역할은 `correct`가 맡습니다. 설치기는 없어진 스킬의 링크를 지우지 않으므로, 이미 설치한 장비에서는 `~/.agents/skills/improve-codebase-architecture`와 Claude Code 설정 디렉터리의 같은 이름 링크를 직접 지웁니다. `harness-flow`와 `repo-bootstrap`은 이 저장소가 처음부터 쓴 스킬입니다. `harness-flow`는 저장소의 상태를 읽어 다음 스킬을 정하는 라우터이고, `repo-bootstrap`은 기본 스택의 정본(`skills/repo-bootstrap/STACKS.md`)과 확인을 마친 템플릿을 함께 둡니다. `pstack`의 모드 스킬, 플레이북, 원칙 스킬 묶음, 자동화 팩은 편입하지 않았습니다.

이 저장소 자신도 같은 장치를 씁니다. `scripts/check-repo.ts`가 과거에 반복된 두 가지 실수(인용하지 않은 스킬 프런트매터, 깨진 상대 링크)를 `mise run check`에서 막고, `.agents/skills/verify-hstack/`가 이 저장소의 검증 스킬입니다.

2026-10-06에는 [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills/tree/dda3841f0b294e01e93b1541486beefbfab0915e)의 MIT 마케팅 스킬 50개 가운데 32개를 단일 진입점 `marketing`으로 다시 써서 편입했습니다. 상류의 50개 description은 합계 37,200자이므로 그대로 설치하지 않고, 짧은 description 하나와 영역별 참조 11개(`references/`)로 나눴습니다. 상류의 고정 컨텍스트 파일 `.agents/product-marketing.md` 대신, 대상 레포의 문서 관례에서 마케팅 컨텍스트를 찾고 출처 권위 순서와 claim ledger로 모든 제품 주장을 근거에 묶습니다. 게시·발송·예약·연락·광고 집행은 명시적 승인 전까지 초안으로만 남깁니다. 가격·이메일·광고·이탈 방지 6개는 보류하고, B2B 영업·리드 수집·SMS·ASO·이미지·영상·실존 인물 페르소나 12개와 `tools/`의 CLI·파트너 자료는 제외했습니다. 고정 revision·입력 해시·로컬 변경·제외 목록은 `third-party/adopted-skills.json`, 원저작자 고지는 `skills/marketing/LICENSE`에 있습니다. 판단 평가는 가상 제품 fixture를 쓰는 `skills/marketing/evals/evals.json`에 있습니다.

2026-12-02에는 [phuryn/pm-skills](https://github.com/phuryn/pm-skills/tree/9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef)의 MIT 자료 가운데 `pm-product-discovery`의 `discover`·`brainstorm` 명령과 발상·가정·실험·Opportunity Solution Tree 스킬 여덟 개를, 진입 스킬 `pm`과 첫 플레이북 `playbooks/discovery.md`로 한국어로 다시 써서 편입했습니다. 상류는 명령이 스킬을 부르는 2층 구조이지만, 여기서는 명령을 플레이북으로 옮기고 스킬에서는 상류가 고유하게 정한 형식(기존 제품의 네 위험 범주와 신제품의 여덟 범주, Impact × Risk 사분면별 조치, XYZ 가설과 프리토타입)만 남겼습니다. 진행 방식은 일반 스킬이 소유하고 내용은 `pm`이 소유합니다: 발상은 `brainstorming`에, 사람의 선호로 갈리는 결정은 `akinator`에, 써 봐야 아는 가정은 `prototype`에 넘기며, `brainstorming`에는 호출한 작업이 넘긴 각도를 먼저 쓰고 결과의 경로를 돌려주는 줄을 더했습니다. `akinator`에는 호출한 작업이 넘긴 후보로 시작한다는 줄을 더했습니다. 시장·경쟁사·사용자에 관한 사실은 파일이나 인용한 출처에 묶고, 묶지 못한 것은 가정으로 표시합니다. 나머지 단계의 플레이북은 보류했고, GTM·마케팅·`pm-toolkit`·`pm-ai-shipping`·`live-polls`·`live-qa`는 제외했습니다. 고정 revision·입력 해시·로컬 변경·제외 목록은 `third-party/adopted-skills.json`, 원저작자 고지는 `skills/pm/LICENSE`, 가상 제품 fixture를 쓰는 사례는 `skills/pm/evals/evals.json`에 있습니다.

같은 날 두 번째 단계로 같은 상류의 `pm-execution`에서 `create-prd`·`pre-mortem` 스킬과 `write-prd`·`pre-mortem` 명령을 `pm`의 플레이북 `playbooks/prd.md`와 `playbooks/risk-review.md`로 다시 썼습니다. `prd`에서는 현재 값·목표 값·기간이 붙은 성공 기준과, 근거 없는 주장을 가정으로, 정하지 않은 결정을 열린 질문으로 나누는 규칙만 남겼습니다. `risk-review`에서는 Tiger·Paper Tiger·Elephant의 세 갈래, 출시 전·출시 뒤 30일 안·지켜봄의 시점, 출시 전 위험의 완화 조치·담당·기한만 남기고 출시 뒤의 실패 판정 기준을 더했습니다. 백로그를 다루는 `user-stories`·`job-stories`·`wwas`·`test-scenarios`는 `pm` 없이도 백로그 사례가 요구사항·인수 기준·예외·의존성을 모든 실행에서 충족했고 일부 추가 정책의 가정 표시 누락도 상류 형식이 다루는 문제가 아니어서 편입하지 않았으며, 따라서 `backlog` 플레이북도 만들지 않았습니다. `strategy-red-team`은 가정의 순위를 `discovery`의 가정 지도가 이미 다루므로 편입하지 않았습니다.

같은 날 세 번째 단계로 같은 상류의 `pm-market-research`(`research-users`·`competitive-analysis` 명령과 `customer-journey-map`·`user-personas`·`user-segmentation`·`survey-design`·`market-sizing`·`competitor-analysis` 스킬)와 `pm-product-discovery`(`interview` 명령과 `interview-script`·`summarize-interview` 스킬)를 `playbooks/user-research.md`와 `playbooks/market-research.md`로 다시 썼습니다. `user-research`는 표본 크기·치우침 한계, 행동·JTBD 기반 유형, 요청과 자료에 맞춘 단계별 여섯 칸 고객 여정 지도(근거 없는 감정 점수 금지), The Mom Test 기반 과거 행동 인터뷰 질문지(질문마다 목적·후속 질문, 기록 양식, 주의 신호), 결정에 묶인 설문 규칙을 담습니다. `market-research`는 중개 모델의 총 거래액과 제품 매출 구분, 하향식·상향식 대조와 명시적 계산식, 직접 경쟁과 간접 대안의 통합 비교, 기본 요건과 차별화 기회 구분, 세 갈래 권고와 확인 목록을 담으며, 두 플레이북 모두 외부 사용자·시장·경쟁사 1차 자료 확인이 필요하면 `research`에 인계합니다. 대규모 CSV 감정 점수 분석(`analyze-feedback`, `sentiment-analysis`)과 B2B 고정 템플릿(`market-segments`)은 사례가 요구하지 않거나 `user-segmentation`과 겹쳐 편입하지 않았습니다. 일반 기술·문서·규정 1차 자료 조사는 `research`로, 파일에서 지정 항목만 뽑는 단순 작업과 백로그 분할은 일반 작업으로 둡니다.

같은 날 네 번째 단계로 같은 상류의 `pm-product-strategy`(`strategy`·`business-model`·`value-proposition`·`pricing` 명령과 `product-strategy`·`product-vision`·`startup-canvas`·`business-model`·`lean-canvas`·`value-proposition`·`pricing-strategy`·`monetization-strategy` 스킬)를 `playbooks/strategy.md`와 `playbooks/pricing.md`로 다시 썼습니다. `strategy`는 9개 영역 제품 전략 캔버스(후보 비교, `선택/포기/이유` 트레이드오프 표, North Star·OMTM·가드레일, Build/Buy/Partner 역량, 솔직한 Can't/Won't 방어력), 제품 전략과 비용·수익원을 분리한 스타트업 캔버스(전략 일관성 점검·위험 가정 포함, 명시한 BMC·린 캔버스 형식 우선 지원), 세그먼트별 6부 JTBD 가치 제안과 현재 가치 격차 점검을 담습니다. `pricing`은 셋 이상 수익화·가격 모델 비교, 가치 지표와 가격·티어 구조, 계산식과 추정 표시가 붙은 시나리오별 수익 영향, 영향을 받는 기존 유료·가맹·무료 고객 전환 계획(유예·안내·단계 일정, 전환 대상 없음 분기 포함), 위험과 완화 조치, 가격·지불 의사 검증 실험을 담습니다. 거시 환경 스캔(`market-scan`, `swot-analysis`, `pestle-analysis`, `porters-five-forces`, `ansoff-matrix`)은 사례가 요구하지 않고 기존 `market-research`·`strategy`·`research`와 겹쳐 편입하지 않았습니다. 포지셔닝 카피·가격표 페이지 문구·출시 공지·GTM 캠페인은 `marketing`으로(전략·가격과 함께 요청된 경우에만 주 산출물 저장 뒤 인계), 단순 수치 계산과 항목 추출·백로그 분할은 일반 작업으로 둡니다.

2026-12-03에는 다섯 번째 단계로 같은 상류의 `pm-product-discovery`(`setup-metrics` 명령과 `metrics-dashboard` 스킬)와 `pm-data-analytics`(`analyze-test`·`analyze-cohorts` 명령과 `ab-test-analysis`·`cohort-analysis` 스킬)를 `playbooks/metrics.md`와 `playbooks/analytics.md`로 다시 썼습니다. `metrics`는 가치 전달 중심 North Star(탈락 후보 포함), 3~5개 입력 지표, 3~5개 건강 지표, 1~3개 역지표와 지표 나무, 네 지표 유형 모두에 공통으로 적용되는 선정 근거·산식·원천·시각화·담당·기준선·목표(자료 없는 요청의 가정·수집 예정 표기 포함), 비교 기준·숫자 경계·지속 조건이 붙은 Green·Yellow·Red 경보 임계값과 4단계 검토 주기·계측 공백을 담습니다. `analytics`는 셸 스크립트로 SRM($\chi^2$)·검정력·필요 표본 수·MDE·두 비율 검정·95% 신뢰구간·코호트 리텐션을 직접 계산하게 하며(셸 부재·원시 건수 누락 시 계산·확인 불가 사유와 공식·필요 자료 기재), 원시 자료 없는 분석 설계 전용 분기(`analytics-design.md`)를 두고, A/B 테스트 분기는 확인 가능한 자료로 타당성·가드레일을 통과할 때만 `Ship`을 권고하며, 코호트 분기는 우측 절단 구분, 기간 간 `%p` 변화(중첩 근거가 있을 때만 조건부 잔존율 계산), 초기 편향·계절성·이상 코호트 분리, 정량·정성 후속 조사 계획을 담습니다. 마케팅 채널 UTM·어트리뷰션 측정은 `marketing`으로 보내고, 단독 SQL 생성(`write-query`, `sql-queries`)은 `pm` 없는 기준선 실행에서 이미 취소 제외·우측 절단·0 나눗셈 방지·가정 설명과 실행 검증까지 충족했으므로 편입하지 않고 백로그 분할·단순 수치 계산과 함께 일반 작업으로 둡니다.

같은 날 여섯 번째이자 마지막 단계로 같은 상류의 `pm-product-discovery`(`triage-requests` 명령과 `analyze-feature-requests`·`prioritize-features` 스킬)와 `pm-execution`(`plan-okrs`·`transform-roadmap`·`sprint`·`stakeholder-map` 명령과 `brainstorm-okrs`·`outcome-roadmap`·`prioritization-frameworks`·`sprint-plan`·`retro`·`stakeholder-map` 스킬)를 `playbooks/planning.md`와 `playbooks/delivery.md`로 다시 써서 `phuryn/pm-skills` 편입을 마무리했습니다(보류 항목 0건). `planning`은 선택 전 임의 순위·단일 추천 없이 동등 비중으로 제시하는 OKR 후보안(기본 3개 안 또는 지정 개수, KR별 산식·대상 기준선·제안 목표·담당·게이밍 역지표, OKR·KPI·North Star 연결, `0.7~0.9` 적정 도전 구간과 유지형 KR 채점 규칙, 주간·중반·분기 말 점검 주기, 후보 제시 뒤 선택 시 `akinator` 인계), 해결책과 근본 고객 문제를 분리하고 개별 요청·주제별 수익·유지 신호와 0~1 정규화 Opportunity Score·추정 표시를 갖추는 기능 요청 분류·우선순위(4단계 분류·대안 해결책·가정 검증), 모든 시간 지평(Now/Next/Later)에 공통 성공 지표·가드레일·가정·의존성과 Before → After 전환표를 갖춘 성과 중심 로드맵, 그리고 플레이북 내 복합 요청 통합(`feature-triage-roadmap.md`·`okr-roadmap.md`·`planning-bundle.md`)을 담습니다. `delivery`는 과거 완료 속도(없으면 동일 단위 이론 용량이 있을 때만 70% 가정, 둘 다 없으면 확정 커밋 보류·조건부 후보 제시)·휴가·온콜·15~20% 버퍼 산식과 커밋 3중 게이트(필수 DoR 충족·조건부 커밋 금지, 팀 총합 및 직군별 순 용량 준수, 선행 스토리 커밋·완료 가능성)·핵심 경로·위험·한 문장 목표·DoD 체크리스트를 갖춘 스프린트 계획, Start/Stop/Continue·4Ls·Sailboat 회고(성과·피드백 미제공 시 목표 달성 `확인 불가`와 확인 질문·제안 분기, 2~3개 실행 항목, 이전 회고 이월 점검), 직접·하류 이해관계자의 Power × Interest 4사분면·입장·방치 위험이 포함된 사분면별 소통 계획·이해 충돌 정렬·RACI·에스컬레이션 경로, 그리고 플레이북 내 복합 운영 통합(`delivery-bundle.md`)과 연쇄 인계 시 보호 경로 전체 목록 전달을 담습니다. `meeting-notes`·`summarize-meeting`은 이미 `writing-for-humans`가 회의록을 소유하므로 라우팅 충돌을 피하기 위해 편입하지 않았고, `release-notes`는 대외 출시·업데이트 공지를 `marketing`이 소유하고 내부 변경 이력 편집은 `writing-for-humans`나 일반 작업으로 두어 편입하지 않았습니다.

## 서드파티 스킬

설치 관리자가 내려받은 스킬과 플러그인 checkout은 이 레포가 소유하지 않습니다. 관리형 디렉터리를 복사하면 상류 업데이트와 로컬 사본이 갈라지므로, 공개 핀과 필요한 패치만 보존합니다.

패치는 상류 저장소, 기준 ref, 적용 조건, 필요한 라이선스 고지를 함께 기록합니다. 업데이트 후에는 기준이 여전히 적용되는지 확인하고 해당 구성요소의 테스트를 실행합니다.

## 버전 관리에서 제외하는 것

다음 자산은 커밋하지 않습니다.

1. 토큰, 비밀번호, API 키, OAuth 상태, private feed URL 등 회수나 교체가 필요한 값.
2. 실제 보고 내용, 개인 일정, 사용자·직원 식별자, 개인 이메일, private issue나 MR 본문.
3. 세션 기록, 캐시, 로그, 예약 작업 실행 이력, 데이터베이스, 감사 입력, 원시 benchmark 결과.
4. 홈 절대 경로, trusted workspace, host-specific 상태처럼 공개 예제로 일반화할 수 없는 값.
5. 도구가 소유하고 덮어쓰는 파일. 필요한 경우에도 최소 공개 핀이나 선언적 적용 스크립트만 보존합니다.

`var/`에는 로컬 산출물을 둘 수 있지만 추적 대상이 아닙니다. `.gitignore`는 공개 승인이나 비밀 검사를 대신하지 않습니다. 예제와 fixture는 실제 데이터를 가공하는 대신 처음부터 합성으로 작성합니다.

## 사람 개입 규칙의 위치

T3 Code 스레드에서 실행되는 Claude Code·Codex·Antigravity 세션은 `AGENTS.md`의 안내에 따라 [`docs/agents/hitl.md`](agents/hitl.md)를 사람 개입 규칙으로 읽습니다. Antigravity는 T3 아래에서 저장소 `AGENTS.md`를 로드하지 않으므로, 무인 Antigravity 작업에서는 프롬프트에 적은 명시적 경로가 유일한 연결입니다.

## 앞으로 추가할 자산의 위치

- T3 예약 작업의 정의는 `t3/scheduled/jobs.json`에, 그 실행기와 테스트는 같은 디렉터리에 둡니다. 공개본의 작업 목록은 비워 둡니다.
- 새 개인 스킬은 `skills/<스킬-이름>/SKILL.md`에 두고 공개 환경에서 의미가 통하는 이름과 입력 계약을 사용합니다.
- 실제 업무 자료에서 추출한 corpus는 공개 저장소에 추가하지 않습니다. 예제와 fixture는 처음부터 합성 자료로 작성합니다.
- 생성 보고서, 실행 데이터, 임시 측정값은 자산 종류와 관계없이 `var/` 아래에 둡니다.

새 자산은 정본과 작성 주체를 먼저 정한 뒤 배치합니다. 사람이 유지하는 선언은 심링크하고, 도구가 쓰는 상태는 공개 적용 명령이나 최소 핀으로 재현한다는 원칙을 유지합니다.
