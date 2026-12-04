---
name: make-video
description: README, PR, 문서에 넣을 짧은 영상, GIF, 애니메이션을 만들 때 쓴다. 터미널 데모(VHS)와 코드로 그린 설명 애니메이션, 데모가 출력과 어긋나는지 잡는 검사도 맡는다. 이미 있는 GIF나 영상의 크기나 형식만 바꾸는 일에는 쓰지 않는다.
---

# Make video

결과물은 렌더링한 파일과, 그 파일을 다시 만드는 **원본**(VHS `.tape`, 렌더링 스크립트)의 한 쌍이다. 원본은 결과물과 함께 작업 공간에 두고, 결과물은 원본에서만 만든다. 렌더링한 파일은 측정하고, 영상을 볼 수 있는 다른 모델에게 보인 뒤에 넘긴다.

이미 있는 파일의 크기를 줄이거나 형식만 바꾸는 일이면 아래 절차를 건너뛴다. 바꾸고, `ffprobe`로 결과를 재고, 전후의 크기와 프레임 수를 두세 줄로 답한다.

## 1. 원본을 쓴다

새 원본은 결과물 옆(예: `docs/media/`)에 두고, 이미 있는 원본은 그 자리에서 고친다. 임시 디렉터리에는 렌더링 중간 파일만 둔다. 화면에 보여 주는 값(옵션, 수치, 출력)은 소스에서 가져오고, 그 출처(파일과 줄, 실행한 명령)를 답에 적는다.

- 터미널 데모는 2절의 VHS tape로 쓴다.
- 그림과 도표가 움직이는 애니메이션은 프레임 번호 하나로 화면 전체가 정해지는 스크립트로 쓴다. 프레임 `i`는 시각 `i / fps`에서 계산한 상태만 그린다. 벽시계, 타이머, 시드 없는 난수, 네트워크를 읽으면 같은 원본이 다른 영상을 낸다. 장비에 이미 있는 도구(ffmpeg, Playwright의 Chromium, Pillow)로 그리고, 새 의존성을 들여야 하면 묻는다.

완료 기준: 원본이 작업 공간에 있고, 원본을 한 번 실행하면 결과물이 그 경로에 생긴다.

## 2. 터미널 데모는 VHS로 녹화한다

`vhs --version`을 실행해 판을 답에 적는다. 0.12.1과 2.0.0(2026-12-04)은 tape 문법이 같지만 렌더링 결과는 다르다. `vhs`가 PATH에 없으면 설치하거나 이미지를 받지 않고, 렌더링 명령과 아직 렌더링하지 않았다는 사실을 답에 적는다.

```tape
Output docs/media/demo.gif

Set Shell "bash"
Set FontSize 18
Set Width 960
Set Height 420
Set CursorBlink false

Hide
Type `export REPO=$PWD DEMO=$(mktemp -d) && export HOME=$DEMO XDG_CONFIG_HOME=$DEMO/.config XDG_DATA_HOME=$DEMO/.local/share XDG_STATE_HOME=$DEMO/.local/state XDG_CACHE_HOME=$DEMO/.cache && unset CLAUDE_CONFIG_DIR CODEX_HOME && cd $DEMO && clear`
Enter
Show

Type "tool init"
Enter
Wait+Screen /(?m)^created /
Sleep 2s

Hide
Type `cd "$REPO" && rm -rf "$DEMO"`
Enter
```

- **격리:** 녹화는 `mktemp -d`로 새로 만든 디렉터리 안에서만 일하고, 끝에서 그 디렉터리만 지운다. `HOME`과 `XDG_*`, 도구별 설정 경로 변수를 그 안으로 돌려서 실제 경로와 설정이 화면에 나오지 않게 한다.
- **기다림:** 출력이 나와야 하는 명령마다 `Enter` 뒤에 `Wait+Screen /(?m)^<그 출력 줄의 앞부분>/`을 둔다. 기다린 출력이 제한 시간(기본 15초, `Set WaitTimeout`) 안에 나오지 않으면 `vhs`가 `recording failed`와 종료 코드 1로 끝난다. 줄 머리(`^`)에 고정해야 프롬프트 뒤에 입력한 명령 줄과 맞지 않는다. 줄 끝(`$`)은 붙이지 않는다. 붙이면 출력이 나와도 맞지 않는다.
- **검사:** 이 기다림이 데모의 검사다. 데모한 출력이 바뀌거나 명령이 깨지면 렌더링이 실패한다. GIF 바이트와 `.txt` 출력은 같은 tape라도 렌더링할 때마다 달라지므로 비교하지 않는다. CI에 붙일 때는 `charmbracelet/vhs-action@v3`(VHS 2.0.0 이상을 설치한다)로 tape를 렌더링하고, 데모 명령이 CI에서 실행되게 준비한다. GIF는 다시 렌더링해 커밋하거나 artifact로 올려 사람이 본다.
- **화면:** 데모 출력은 한 화면에 들어가게 줄인다. `Set`은 첫 동작 앞에만 둔다(뒤의 `Set`은 무시된다). `/`로 시작하는 `Output` 경로는 따옴표로 감싼다. 텍스트 `Output`은 처음 하나만 쓰인다.
- **공개:** GIF는 저장소나 PR에 직접 올린다. `vhs publish`(`-p`, `VHS_PUBLISH=true`)는 GIF를 공개 URL에 올리고 SSH 키를 만들고, `vhs serve`는 남의 tape를 이 장비에서 실행하며, `vhs record`는 비밀값을 포함한 키 입력을 기록하므로 쓰지 않는다.

완료 기준: tape의 마지막 출력 뒤에 `Wait+Screen`이 있고, `vhs <tape>`가 종료 코드 0으로 결과물을 만들었다.

## 3. 측정하고 보인다

`ffprobe`로 길이, 폭·높이, fps, 프레임 수를 재고 파일 크기를 잰다. 요청이나 목적지의 한계(GitHub 첨부는 10MB)를 넘으면 원본을 고쳐 다시 렌더링한다.

그다음 영상을 볼 수 있는 Gemini에게 보인다. `agy`의 `read_file`은 MP4를 1초에 한 장씩 프레임으로 넘기지만, GIF는 첫 프레임 한 장만 넘긴다. 그래서 GIF는 MP4로 바꿔서 보인다. 1초보다 짧은 장면을 보아야 하면 `setpts=4*PTS`로 늦춘 사본을 보이고 시각을 4로 나눈다.

```bash
ffmpeg -v error -y -i demo.gif -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" "$REVIEW_DIR/demo.mp4"
agy --model gemini-4-neon-high --mode plan --add-dir "$REVIEW_DIR" --print-timeout 600s -p="$(cat "$REVIEW_DIR/prompt.md")"
```

`prompt.md`에는 영상 경로, 보여 주려는 것, 1절에서 소스로 확인한 값을 적고 아래를 묻는다.

- 장면마다 시작·끝 시각과 화면의 문구를 그대로 적는다.
- 소스의 값과 다르게 보이는 값, 잘리거나 겹치거나 읽기 어려운 글자, 마지막 프레임이 결과를 보여 주는지, 실제 홈 경로·사용자 이름·토큰처럼 공개되면 안 되는 문자열을 찾는다.
- 지적은 `t=<초> · <위치> · <문제> → <고칠 것>` 한 줄로 쓰고 P0(틀린 값, 잘림, 노출)과 P1(그 밖)으로 나눈다.

검토자의 지적은 받은 `t=` 줄 그대로 답에 옮긴다. P0이 남아 있으면 원본을 고쳐 다시 렌더링하고 다시 보인다. 회차는 셋까지 돌리고, 그 뒤에도 남은 지적은 답에 옮긴다. `agy`가 없거나 실패하면 프레임을 직접 뽑아 보고, 영상 모델이 보지 않았다고 답에 적는다.

완료 기준: 측정값이 한계 안에 있고, 마지막 검토에 P0이 없거나 남은 P0이 답에 있다.

## 4. 보고한다

답의 첫머리에 결과물을 둔다.

```markdown
<결과물 경로> (<형식>, <길이>s, <폭>×<높이>, <fps>fps, <크기>)
원본: <경로>, 다시 만들기: `<명령>` (VHS <판>)

측정한 것: <ffprobe 값, 렌더링 종료 코드, 크기 한계 대조>
본 것: t=<초> <관찰> (<본 모델 이름, 또는 직접 본 프레임>)
보지 못한 것: <소리, 1초보다 짧은 장면, 실행하지 못한 렌더링>
```
