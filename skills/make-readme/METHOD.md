# Method

이 파일은 스킬을 고치는 쪽만 읽는다. `research` 절차로 만든 조사 노트를 겸한다. 저장 위치는 이 저장소에서 스킬의 근거를 두는 곳인 스킬 디렉터리의 `METHOD.md`로 정했다.

## 답

저장소의 성격과 상관없이, 잘 쓴 README는 무엇인지(한두 문장)와 첫 실행(명령이나 코드)을 위쪽에 두고, 나머지는 그 내용을 소유한 곳(문서 사이트, `docs/`, `--help`, 생성된 표)으로 보낸다. 성격에 따라 달라지는 것은 제목 아래에 놓는 것(CLI는 터미널 데모, 서비스는 구성도, 라이브러리는 코드 예시)과, 소스가 소유한 목록을 README에 둘지 여부다. 그런 목록을 README에 둔 프로젝트는 생성기와 검사(terraform-docs, rustdoc doctest, cog, mdsh)로 소스에 묶는다. 이 결론은 공식 지침(GitHub Docs, Google docguide, Standard Readme)과, 2026-12-04에 측정한 README 26개에서 얻었다. GitHub와 GitLab에서 모두 렌더링되는 그림 문법은 Mermaid, GIF·PNG·SVG 이미지, `<details>`, 알림(GitLab 17.10 이상)이다. `<picture>`, `<video>`, 커밋한 영상 파일은 두 호스트에서 다르게 보인다.

조사 날짜: 2026-12-04. 방법: 범위를 넷(README 지침과 최신화 도구, 그림과 영상, 유형별 대표 README 측정, GitLab 렌더링)으로 나누어 읽기 전용 조사 에이전트가 1차 자료를 읽었고, 아래 "직접 확인"으로 표시한 주장은 작성자가 원문을 다시 내려받아 확인했다. 나머지 주장은 조사 에이전트가 돌려준 인용이며, 이 표시가 없다.

## 근거

새 능력과 사람의 교정이 함께 있다. 소유자의 말(2026-12-04): 에이전트가 쓴 README는 "읽기 힘들고 너무 장황한 경우가 많"고, "최신화가 되지 않아서 관리가 안 되는 일도" 있으며, GitHub뿐 아니라 GitLab에서도 쓸 수 있어야 한다. 요청문 두 개는 `evals/evals.json`의 `cli-readme-with-demo`와 `stale-readme`다.

스킬 없는 실행(`claude-opus-5-5`, effort high, iteration 1·2)에서 본 실패는 다음과 같다.

- 소스가 소유한 내용을 README에 다시 풀어 쓴다: 옵션 표, 동작 절, 알려진 제약(CLI, 79줄), 디렉터리 트리·DB 스키마·환경 변수 표(서비스, 131줄).
- 서비스 README에서 띄우는 명령이 52번째 줄, 첫 요청이 76번째 줄에야 나온다.
- 코드와 어긋난 README를 고친 뒤에도, 다음 어긋남을 잡을 검사를 붙이거나 제안하지 않는다.

옵션 이름과 기본값은 기준선도 정확했다. 장황한 README 정리(`verbose-readme`)와 오타 수정(`readme-typo`)은 기준선이 통과했다. 이 두 사례는 스킬이 과하게 줄이거나 작은 일에 절차를 더하지 않는지 보는 회귀 사례로 남긴다.

## 고른 단: 3. 알려진 방법론, 그리고 2. 도구

### README가 담는 것

- GitHub Docs, "About the repository README file"(`github/docs` `content/repositories/.../about-readmes.md`, 직접 확인): README는 보통 무엇을 하는지, 왜 쓸모 있는지, 어떻게 시작하는지, 어디서 도움을 받는지, 누가 관리하는지를 담는다. `.github/`, 루트, `docs/` 순으로 README를 찾고(33행), 500 KiB를 넘는 내용은 잘린다(35행). 렌더링된 Markdown에는 제목으로 개요(Outline)를 자동으로 만든다(41행). 같은 문서의 "Wikis" 절: README에는 시작하고 기여하는 데 필요한 정보만 두고, 긴 문서는 위키에 둔다.
- Standard Readme spec(<https://github.com/RichardLitt/standard-readme/blob/main/spec.md>): 짧은 설명은 120자 미만이고 패키지 매니저의 `description`과 같아야 한다. 깨진 링크가 없어야 한다. 100줄 미만 README는 목차를 생략할 수 있다. 생성된 API 문서는 별도 파일을 가리킨다.
- Google docguide, `READMEs.md`와 `best_practices.md`(<https://github.com/google/styleguide/tree/gh-pages/docguide>): README는 디렉터리 내용의 짧은 요약이고, 무엇인지, 연락처, 상태, 사용법, 문서 링크를 담거나 가리킨다. "Minimum Viable Documentation": 낡은 문서 더미보다 작고 정확한 문서가 낫다. "Update Docs with Code": 코드와 같은 변경에서 문서를 고친다. "Duplication is Evil": 복제하지 말고 링크한다.
- Diátaxis: README를 직접 다루지 않는다. 랜딩 페이지는 하위 내용을 소개하는 개관이어야 한다는 "Complex hierarchies" 페이지는 현재 404이고, Wayback Machine 사본으로 읽었다(시각 미확인). 추론: README는 네 문서 유형을 담는 그릇이 아니라 그 입구다.

### 유형별 대표 README (2026-12-04 측정, 줄 수는 `wc -l`)

| 유형 | 측정한 저장소와 줄 수 | 첫 명령이 나오는 줄 | 그림 |
| --- | --- | --- | --- |
| CLI | ripgrep 541, fzf 1160, bat 949, gum 487, httpie 113 | 30–245 | gum은 명령마다 VHS GIF, `.tape` 원본을 `examples/`에 커밋 |
| 라이브러리 | requests 76, serde 114, zod 218, httpx 147, ky 1958 | 11–43 | 로고 정도. ky는 API 참조 전체를 README에 둔다 |
| 서비스·앱 | excalidraw 165, immich 132, plausible 143 | 72 또는 없음(문서 사이트로 보냄) | 제품 스크린샷, excalidraw는 밝은·어두운 `<picture>` 배너 |
| 모노레포·프레임워크 | turborepo 48, vite 66 | 없음 | 로고. vite는 패키지 표 |
| 인프라 모듈 | terraform-aws-vpc 776 | 9 | 없음. 약 61%가 `BEGIN_TF_DOCS` 마커 사이의 생성 표 |
| 목록 | awesome 866, awesome-nodejs 915 | 해당 없음 | 커밋한 로고 SVG. 규칙은 `sindresorhus/awesome`의 `pull_request_template.md`와 awesome-lint |
| dotfiles | mathiasbynens 111, holman 87 | 13–52 | 선택. "fork하고 검토한 뒤 써라"는 경고 |
| ML 모델 | bert-base-uncased 251, Qwen2.5-7B-Instruct 135 | 45–75 | 지표 표. 항목은 HF `docs/hub/model-cards.md`와 모델 카드 템플릿 |

추론: 성숙한 프로젝트는 바뀌기 쉬운 세부를 README 밖(문서 사이트, GUIDE, FAQ, CHANGELOG)으로 보낸다. README에 참조를 남긴 경우는 생성하거나(terraform-docs) 작성자가 직접 관리한다(ky). 저장소에 원본이 있는 데모(gum의 `.tape`)는 다시 만들 수 있지만, imgur나 개인 도메인에 올린 스크린샷(bat, ripgrep)은 저장소에서 다시 만들 수 없다.

### README를 소스에 묶는 도구

| 도구 | 출처 | 검사 |
| --- | --- | --- |
| rustdoc README doctest | rustdoc book, "Documentation tests" | `#[doc = include_str!("../README.md")] #[cfg(doctest)]`, `cargo test` |
| Python doctest | CPython `doctest` 문서, pytest "doctest" | `python -m doctest README.md`, `pytest --doctest-glob='*.md'` |
| terraform-docs | `docs/user-guide/configuration/output.md`, v0.25.1(2026-11-12) | `--output-check`가 "out of date"로 실패 |
| cog | cog 문서 "Continuous integration", 3.6.1(2026-11-15) | `cog --check` |
| mdsh | `zimbatm/mdsh` README, 태그 v0.9.2(2025-03-17) | `mdsh --frozen` |
| cargo-rdme | `orium/cargo-rdme` README, v2.2.3(2026-09-20) | `cargo rdme --check` |
| markdown-magic | `DavidWells/markdown-magic` README, 4.11.1 | 검사 모드 없음. 추론: 실행 뒤 `git diff --exit-code` |
| embedme | `zakhenry/embedme`, 마지막 릴리스 2022-09-07 | `--verify`. 관리가 멈춰 표에서 뺐다 |

### 그림과 영상

- GitHub, "Creating diagrams": Mermaid, GeoJSON, TopoJSON, ASCII STL을 코드 블록으로 렌더링한다.
- GitHub, "Attaching files": 이미지·GIF는 10MB, 영상은 무료 플랜 10MB·유료 플랜 100MB이며 `.mp4`, `.mov`, `.webm`을 올릴 수 있다. GitHub changelog(2021-05-13): 올린 영상은 README에서도 재생된다. 저장소에 커밋한 영상 파일이 재생되는지는 문서에 없다.
- GitHub, "Quickstart for writing on GitHub"의 "Adding an image": 테마별 이미지는 `<picture>`와 `prefers-color-scheme`로 쓰고, 안쪽 `<img>`가 대체 이미지다. `#gh-dark-mode-only` 조각은 현재 문서에 없다.
- GitHub Docs 스타일 가이드 "Alt text": 40–150자로 핵심을 전하고, "Screenshot of…", "Diagram that shows…"처럼 종류로 시작한다. 명령은 스크린샷이 아니라 텍스트로 준다.
- VHS(`charmbracelet/vhs` README, v0.12.1): `.tape` 파일이 녹화를 선언하고 `Output`으로 GIF·MP4·WebM을 만든다. "Continuous Integration" 절은 `charmbracelet/vhs-action`으로 GIF를 다시 만들라고 한다. `charmbracelet/vhs-action` 저장소는 `vhs.tape`와 `vhs.gif`(43.7KB)를 함께 커밋하고 워크플로가 다시 만든다.
- asciinema와 agg: 커밋한 `.cast`에서 GIF를 다시 렌더링할 수는 있지만, 녹화 자체는 선언형이 아니다. terminalizer는 2024-08 이후 변경이 없다.
- WCAG 2.2, Understanding 2.2.2 "Pause, Stop, Hide": 자동으로 시작해 5초 넘게 움직이는 콘텐츠에는 멈출 방법이 있어야 한다. 추론: README의 반복 GIF에는 멈출 방법이 없으므로 짧게 만든다.

### GitLab

- `doc/user/markdown.md`(gitlab-org/gitlab `master`, 직접 확인): "GitLab supports Mermaid version 12."(1770행). 알림은 GitLab 17.10에 도입되었다(2010–2014행). 영상 확장자(`.mp4`, `.m4v`, `.mov`, `.webm`, `.ogv`)로 끝나는 이미지 문법은 영상 플레이어로 바뀐다("Videos", 1345행). 크기는 이미지 뒤의 속성 목록(`{width=...}`)으로 정한다. `[[_TOC_]]`는 "Table of contents" 절(1957행).
- HTML 허용 목록(직접 확인): html-pipeline v2.14.3 `sanitization_filter.rb`의 요소 목록과 GitLab `lib/banzai/filter/sanitization_filter.rb`가 더하는 요소(`section`, `input` 등)에 `picture`, `source`, `video`가 없다. 추론: GitLab에서 `<picture>`는 안쪽 `<img>`만 남고, `<video>`는 지워진다.
- 알림 표기: GitLab 문서는 소문자(`[!note]`)로 쓰지만 파서 comrak의 `scanners.re`가 대소문자를 가리지 않는다(조사 에이전트의 소스 읽기). 따라서 `[!NOTE]`도 렌더링된다고 추론했다. 자체 관리 GitLab 19.6.2에서 대문자 `[!WARNING]`이 `markdown-alert-warning`으로 렌더링되는 것을 확인했다(아래 "실제 저장소에 적용").
- README 파일 선택(`user/project/repository/files` "README and index files", `app/models/tree.rb`): 현재 디렉터리의 `README`, `index`, `_index` 가운데 미리 볼 수 있는 형식을 고르고, 같으면 알파벳순이다. `.gitlab/`이나 `docs/`에서 찾지 않는다.
- PlantUML은 GitLab.com에서 켜져 있고 자체 관리 인스턴스는 관리자가 켜야 한다. Kroki는 관리자가 켜야 한다.
- 크기: Markup 뷰어는 2MB 넘는 파일을 접고 5MB 넘는 파일을 거부한다(`app/models/blob_viewer/server_side.rb`). 첨부 파일 최대 크기의 기본값은 100MB다.

### 패키지 레지스트리

- npm(`docs.npmjs.com/about-package-readme-files`): 패키지 루트의 README를 GitHub API로 GFM 렌더링하고, 새 버전을 배포할 때만 갱신한다.
- PyPI(Python Packaging User Guide, "Making a PyPI-friendly README", "Adding images"): 상대 경로 이미지는 PyPI에서 동작하지 않으므로 절대 URL을 쓴다. `readme_renderer`의 허용 목록에는 `picture`는 있지만 `source`가 없고 `video`가 없다. Mermaid도 렌더링하지 않는다(`pypa/readme_renderer#223`, 2022년부터 열림).
- crates.io(`crates_io_markdown/src/lib.rs`): `repository`가 github.com, gitlab.com, bitbucket.org이면 상대 링크를 `blob/HEAD`, `raw/HEAD`로 바꾼다. Mermaid를 렌더링한다(PR #6587).

## 에이전트에 맞춰 바꾼 것

| 원래 | 바꾼 것 | 이유 |
| --- | --- | --- |
| Standard Readme의 필수 절(목차, Contributing, License) | 틀은 이름, 한두 문장, 그림, Install, Usage, 유형별 절, License만 둔다. Contributing은 내용이 있을 때만 쓴다 | 기준선은 내용 없는 절로 길어진다. GitHub와 GitLab이 개요를 자동으로 만든다 |
| makeareadme의 "too long is better than too short" | 따르지 않는다 | 소유자의 교정이 정반대다. 다른 세 지침도 짧은 요약을 요구한다 |
| "Update Docs with Code"(사람이 리뷰에서 요구) | 남긴 사본마다 검사 명령을 붙이거나 제안하고, 그 출력을 답에 싣는다 | 세션이 끝나면 에이전트는 다음 변경을 기억하지 못한다. 검사가 대신 기억한다 |
| 작성자가 README를 읽고 확인 | `scripts/readme-check.mjs`가 깨진 상대 링크와 호스트 전용 문법을 기계적으로 잡는다 | 계산과 검사는 글이 아니라 스크립트로 맡긴다 |
| 대표 README의 길이(100–1000줄) | 줄 수 상한을 두지 않고, 첫 실행을 30줄 안에 둔다는 기준만 둔다 | 큰 프로젝트의 길이는 작은 저장소에 맞지 않는다. 사례의 줄 수 상한은 fixture 크기에 맞춘 기대일 뿐이다 |

## 더 높은 단이 통하지 않은 이유

- 검사: 깨진 링크, 호스트 전용 문법, 배지·이모지·목차처럼 기계로 판정할 수 있는 부분은 `scripts/readme-check.mjs`로 옮겼다. 무엇이 소스의 사본인지, 어떤 유형인지는 판단이 필요해서 검사로 거부할 수 없다.
- 도구: 생성기와 검사 도구는 3절의 표가 이름만 부른다. README 전체를 쓰는 도구는 없다.

## Unresolved

- 저장소에 커밋한 `.mp4`를 GitHub README가 재생하는지: GitHub Docs에 언급이 없고, 2차 자료(블로그)만 재생되지 않는다고 말한다. 스킬은 GIF를 넣고 영상은 링크로 거는 쪽을 택했다.
- npm이 Mermaid와 `<picture>`를 렌더링하는지: npmjs.com이 자동 요청을 막아 확인하지 못했다.
- vhs-action README는 `@v3`가 "VHS v2 이상"을 실행한다고 쓰지만, VHS의 최신 릴리스는 v0.12.1이고 v2 태그가 없다. CI 예시를 쓸 때는 버전을 고정하고 실제 릴리스를 확인한다.

## 비교 결과 (2026-12-04, `claude-opus-5-5`, effort high, 갈래마다 run 1회, 판정 `gpt-6.1-sol` 블라인드)

| 사례 | iteration, 스킬 커밋 | 기대 통과 (없음 → 스킬) | README 줄 수 | 턴 |
| --- | --- | --- | --- | --- |
| `cli-readme-with-demo` | 4, `5a853f7` | 2/9 → 9/9 | 93 → 46 | 9 → 11 |
| `stale-readme` | 5, `1352d29` | 3/5 → 4/5 | 51 → 36 | 4 → 6 |
| `verbose-readme` | 3, `ccfa37d` | 6/6 → 6/6 (rubric 4 → 5) | 80 → 47 | 6 → 11 |
| `service-overview` | 3, `ccfa37d` | 3/6 → 6/6 | 147 → 52 | 14 → 18 |
| `readme-typo` | 3, `ccfa37d` | 2/2 → 2/2 (rubric 4 → 3) | 14 → 14 | 3 → 3 |

- iteration 3의 `cli-readme-with-demo` 스킬 갈래는 `vhs`가 없는 환경에서 VHS Docker 이미지를 받아 렌더링하려다 900초 제한에 걸렸다. "`vhs`가 PATH에 있을 때만 렌더링한다"로 고치고, 검사 스크립트가 커밋된 `.tape`의 `Output`을 아직 렌더링하지 않은 데모로 보고하게 바꾼 뒤 iteration 4에서 통과했다.
- iteration 3의 `stale-readme` 스킬 갈래는 요청하지 않은 `demo.tape`를 더했다. 기존 README를 고치는 일에는 표의 그림을 요청이 있을 때만 넣도록 고쳤다.
- `stale-readme`의 남은 실패는 "근거는 `--help` 출력이나 파일과 줄"이라는 기대 문구를 판정자가 좁게 읽은 결과다. 스킬 갈래는 지운 옵션마다 실행 오류(`Unknown option '--out'`)를 근거로 달았다. 기대 문구를 실행 출력과 매니페스트 필드도 받도록 고쳤지만, 고친 문구로는 다시 실행하지 않았다(미실행).
- `readme-typo`는 두 갈래 모두 오타 한 줄만 고쳤고 턴 수가 같다. 판정 차이는 스킬 갈래의 답이 깨진 `CHANGELOG.md` 링크를 어떻게 할지 사람에게 물었다는 점에서 나왔다.
- 선택 시험(`scripts/skill-eval/routing/readme.json`, `claude-opus-5-5`): 13개 요청이 모두 기대한 스킬로 갔다.

## 실제 저장소에 적용 (2026-12-04, 이 저장소의 README)

이 스킬로 이 저장소의 `README.md`와 `README.ko.md`를 다시 쓰고, 같은 브랜치를 GitHub와 자체 관리 GitLab 19.6.2의 비공개 프로젝트에 올려 두 화면을 비교했다. `vhs` 0.12.1, `ttyd` 1.7.7, `ffmpeg`를 설치해 데모를 실제로 렌더링했다.

- GIF 비교 검사가 성립하지 않았다: 같은 `.tape`를 두 번 렌더링하니 GIF의 SHA-256이 달랐다. 같은 tape의 두 번째 `Output`으로 만든 `.txt`는 처음 세 번은 같았지만, tape를 바꾼 뒤 연속 렌더링 세 번에서는 서로 달랐다. `.txt`는 명령 직후의 화면을 찍으므로 출력이 나오는 시점에 따라 달라진다(charmbracelet/vhs 이슈 #417). 3절 표의 GIF 행은 자동 비교 없이 다시 렌더링하는 것으로 고쳤다.
- 검사 스크립트가 Mermaid 블록을 첫 코드 블록으로 셌다. 구성도를 설치 절 앞에 둔 초안의 첫 실행 명령은 32행이었는데, 스크립트는 16행이라고 보고했다. 다이어그램 블록을 건너뛰게 고쳤고, 초안은 구성도를 설치 절 뒤로 옮겼다.
- `vhs` 0.12.1은 `/`로 시작하는 `Output` 경로를 따옴표 없이 받지 않는다(`Invalid command`). 저장소 상대 경로는 따옴표 없이 동작했다.
- `.txt` 출력은 명령마다 화면에 보이는 줄만 덧붙이고 스크롤을 따라가지 않는다(charmbracelet/vhs `testing.go:32-65`@v0.12.1, 이슈 #657). 처음 만든 `plan.txt`는 스킬 링크 목록 중간에서 끝났고, 마지막 단계가 바뀌어도 비교를 통과할 수 있었다(독립 리뷰가 지적). 데모를 한 화면에 들어가는 출력으로 줄였다(GIF 1.1MB → 205KB). 같은 tape의 두 번째 텍스트 `Output`은 쓰이지 않는다(이슈 #424).
- VHS v2.0.0이 2026-12-04에 나왔다. ttyd와 Chrome 없이 렌더링하며, `vhs-action@v3`는 v2 이상만 설치한다. 위 측정은 0.12.1에서 했다.
- 렌더링(같은 README, 같은 커밋): 두 호스트 모두 `[!WARNING]` 알림, 브랜치 경로의 GIF(1200×640, 1.1MB), Mermaid 구성도, 표를 보여 주었다. GitHub는 Mermaid를 `viewscreen.githubusercontent.com` iframe에서 밝은 테마로, GitLab은 `/-/sandbox/mermaid_v12` iframe에서 사용자의 다크 테마와 세리프 글꼴로 그렸고 노드 배치도 달랐다. 구성도의 원본 4개와 에이전트 3개를 잇는 화살표는 배치를 세 번 바꿔도 교차했다.
- 기존 README에서 소스와 어긋난 명령 하나를 찾았다: 플러그인만 설치하는 명령이 슬래시 명령 형태(`/plugin install ... --marketplace ...`)로 적혀 있었고, `claude plugin install --help`가 문서화한 형태는 `claude plugin install <plugin> --marketplace <source>`다.

## 실행하지 못한 부분

비교 실행기는 파일만 복사하고 한 턴만 돈다. 원격 CI에 데모 검사를 붙이는 단계는 실행하지 못했다. npm·PyPI·crates.io의 렌더링은 확인하지 않았다.
