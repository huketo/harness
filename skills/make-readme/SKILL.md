---
name: make-readme
description: README를 새로 쓰거나, 길고 읽기 힘든 README를 줄이거나, 코드와 어긋난 README를 최신으로 맞출 때 쓴다. README에 데모 GIF나 구성도를 넣을 때도 쓴다. 오타나 링크 하나를 고치는 작은 편집에는 쓰지 않는다.
---

# Make README

README는 저장소의 입구다. 무엇인지와 어떻게 시작하는지만 담고, 나머지는 그 내용을 소유한 곳(`--help`, 매니페스트, 설정 파일, `docs/`, 생성된 API 문서)으로 보낸다. README에 옮겨 적은 사실은 모두 소스의 **사본**이고, 사본은 소스가 바뀌는 순간 낡는다. 사본은 적게 두고, 꼭 두어야 하는 사본은 생성하거나 검사로 소스에 묶는다.

README의 오타나 링크 하나를 고치는 일이면 그 줄만 고치고 끝낸다.

## 1. 소스를 읽고 유형을 정한다

매니페스트, 진입점, `--help` 출력, compose·CI 파일, `git remote -v`를 읽는다. 기존 README가 있으면 그 주장을 하나씩 소스와 대조한다.

| 유형 | 제목 바로 아래 | 본문 |
| --- | --- | --- |
| CLI | 한 문장, 터미널 데모 GIF | 설치, 실행해 본 예시, `--help` |
| 라이브러리 | 한 문장, 가장 짧은 코드 예시 | 설치, 문서 링크 |
| 서비스·앱 | 한 문장, Mermaid 구성도 | 띄우는 명령과 첫 요청, 설정·운영 문서 링크 |
| 모노레포·프레임워크 | 한 문장, 문서 링크 | 패키지 표(각 패키지 README로 링크) |
| 인프라 모듈 | 한 문장, 사용 예시 | 입력·출력 표는 terraform-docs로 생성 |
| 목록·문서 저장소 | 주제 한 문장 | Contents와 항목 |
| dotfiles·개인 설정 | 남의 설정을 그대로 쓰지 말라는 경고 | 부트스트랩 명령, 파일 배치 규칙 |
| ML 모델·데이터셋 | Hugging Face 모델 카드의 항목을 따른다 | 용도와 한계, 빠른 시작, 학습·평가 |

기존 README를 줄이거나 최신으로 맞추는 일이면 표는 덜어 낼 것을 가리는 데만 쓰고, 표의 그림은 사람이 요청했을 때만 새로 넣는다.

완료 기준: 유형 하나를 골랐고, README에 쓸 사실마다 근거(파일과 줄, 또는 실행한 명령의 출력)가 있으며, README가 렌더링될 곳(GitHub, GitLab, npm·PyPI·crates.io)을 안다.

## 2. 쓴다

```markdown
# <이름>

<무엇을 하는지 한두 문장. 매니페스트의 description과 맞춘다.>

<데모 GIF나 구성도 하나. 유형에 없으면 뺀다.>

## Install
<명령 하나와 전제 조건(런타임 버전).>

## Usage
<실제로 실행해 본 예시. 옵션 목록은 `--help` 출력을 그대로 붙이거나 `<cmd> --help`를 가리킨다.>

## <유형에 필요한 절 한두 개: 설정, 문서, 패키지 표>

## License
<매니페스트나 LICENSE 파일에 적힌 것.>
```

- 첫 실행 명령이나 코드 예시는 30줄 안에 둔다.
- 옵션, 환경 변수, 스키마, 디렉터리 트리, API 매개변수처럼 소스가 가진 목록은 소스를 가리키거나 3절의 방법으로 생성한다.
- 사용자가 데이터를 잃을 수 있는 동작은 경고 한 줄로 적는다. 코드를 읽다 찾은 그 밖의 버그와 제약은 README가 아니라 답에 보고한다.
- 기존 README의 언어를 따른다. 번역본(`README.<lang>.md`)이 있으면 같은 주장을 함께 고친다.
- 링크와 이미지는 상대 경로로 둔다. PyPI에 올라가는 README의 이미지만 절대 URL로 둔다.
- 배지 묶음, 제목의 이모지, 손으로 쓴 목차, 내용 없는 Contributing·Roadmap·FAQ·Acknowledgements, 소스가 뒷받침하지 않는 주장("production ready", "thread-safe")은 넣지 않는다.

완료 기준: README의 모든 주장이 1절의 근거 하나와 이어진다.

## 3. 남은 사본을 소스에 묶는다

README에 남긴 사본마다 저장소의 도구에 맞는 방법 하나를 고른다.

| 사본 | 묶는 방법 | 검사 명령 |
| --- | --- | --- |
| CLI 도움말 | README의 블록과 `--help` 출력을 비교하는 짧은 스크립트, 또는 mdsh의 `<!-- $ cmd -->` 블록 | 그 스크립트, `mdsh --frozen` |
| Rust 예시 | `#[doc = include_str!("../README.md")]`와 `#[cfg(doctest)]` | `cargo test --doc` |
| Python 예시 | `>>>` 예시 블록 | `python -m doctest README.md` 또는 `pytest --doctest-glob='*.md'` |
| Terraform 입력·출력 | terraform-docs의 `<!-- BEGIN_TF_DOCS -->` 주입 | `terraform-docs markdown table --output-file README.md --output-check .` |
| 그 밖의 생성 블록 | cog의 `[[[cog ]]]` 블록 | `cog --check README.md` |
| 터미널 데모 GIF | 커밋한 VHS `.tape`와, 같은 tape의 두 번째 `Output` 줄로 만들어 함께 커밋한 `demo.txt`. GIF는 렌더링할 때마다 바이트가 달라서 비교하지 않는다 | `vhs demo.tape && git diff --exit-code demo.txt` |

저장소에 검사 진입점(`package.json`의 scripts, Makefile, `mise.toml`, CI)이 있으면 거기에 붙이고 실행한다. 새 도구나 CI 설정을 들여와야 하면 붙이지 않고 명령으로 제안한다.

완료 기준: 답에 검사 명령과 그 출력이 있거나, 제안한 검사 명령이 있다.

## 4. 그림과 데모를 넣는다

GitHub와 GitLab에서 똑같이 보이는 문법만 쓴다.

- **구성도:** ` ```mermaid ` 블록으로 쓴다. 노드는 compose나 매니페스트에 있는 구성 요소만, 화살표는 코드에서 확인한 호출만 그린다. PlantUML과 Kroki는 GitHub가 렌더링하지 않고, GitLab에서는 관리자가 켜야 한다. 두 호스트는 Mermaid 판과 테마가 달라서 같은 블록도 배치와 색이 다르게 나오므로, 색이나 위치에 뜻을 싣지 않는다. 원본 여럿이 대상 여럿에 서로 엇갈려 이어지는 관계는 선이 겹치므로 표로 쓴다.
- **터미널 데모:** VHS `.tape`를 커밋하고, `Output` 줄이 README가 넣는 GIF 경로를 가리키게 한다. 녹화는 빈 임시 디렉터리에서 스스로 만든 파일만 다룬다. `vhs`가 PATH에 있을 때만 렌더링해서 GIF를 함께 커밋한다. 없으면 설치하거나 이미지를 받지 않고, 답에 `vhs <파일>.tape` 명령과 아직 렌더링하지 않았다는 사실을 적는다. 반복 재생이 5초 안팎인 10MB 이하의 GIF로 만든다.
- **영상:** README에는 GIF를 넣고, 영상은 링크로 건다. 커밋한 mp4는 GitLab에서만 재생되고, `<video>` 태그는 GitLab이 지운다.
- **테마별 이미지:** 밝은 테마와 어두운 테마에서 모두 읽히는 이미지 하나를 쓴다. `<picture>`를 쓰면 GitLab에는 안쪽 `<img>`만 남는다.
- **alt 텍스트:** 그림이 보여 주는 것을 한 문장으로 쓴다. 예: `Terminal running tidyup --dry-run on a logs folder`.
- `> [!NOTE]` 같은 알림은 GitHub와 GitLab 17.10 이상에서 렌더링된다. `#gh-dark-mode-only`(GitHub 전용), `[[_TOC_]]`와 `{width=...}`(GitLab 전용)는 쓰지 않는다.

완료 기준: README가 넣는 그림마다 파일이 있거나, 그 파일을 만드는 커밋된 원본과 렌더링 명령이 답에 있다.

## 5. 확인하고 보고한다

```bash
node <이 스킬의 디렉터리>/scripts/readme-check.mjs README.md
```

오류(없는 파일을 가리키는 링크와 이미지)는 모두 고친다. 경고는 고치거나, 남긴 이유를 답에 적는다. 아직 렌더링하지 않은 데모는 경고로 나오며, 스크립트가 알려 주는 렌더링 명령을 답에 옮긴다. README에 적은 명령은 실행해 보고, 실행하지 못한 명령은 답에 적는다.

답에는 아래를 싣는다.

- 바꾸거나 지운 주장마다 근거 하나. 바꾼 주장은 파일과 줄, 지운 주장은 그것을 거부하는 실행 출력(예: `Unknown option '--days'`)이나 그 값을 대신하는 파일과 줄
- 3절의 검사 명령과 그 출력, 또는 제안한 검사 명령
- `readme-check.mjs`의 출력과 실행하지 못한 것
