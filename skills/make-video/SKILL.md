---
name: make-video
description: README, PR, 문서, 웹사이트에 넣을 짧은 영상, GIF, 애니메이션을 만들 때 쓴다. 터미널 데모(VHS), 웹 앱 화면 데모, 합성한 배경음을 깐 제품 소개 영상, 랜딩 페이지의 배경·기능 소개 영상, 코드로 그린 설명 애니메이션, 데모가 출력과 어긋나는지 잡는 검사를 맡는다. 내레이션과 생성형 AI 영상, 이미 있는 GIF나 영상의 크기나 형식만 바꾸는 일에는 쓰지 않는다.
---

# Make video

결과물은 렌더링한 파일과, 그 파일을 다시 만드는 **원본**(VHS `.tape`, 렌더링 스크립트)의 한 쌍이다. 원본은 결과물과 함께 작업 공간에 두고, 결과물은 원본에서만 만든다. 렌더링한 파일은 측정하고, 영상을 볼 수 있는 다른 모델에게 보인 뒤에 넘긴다.

이미 있는 파일의 크기를 줄이거나 형식만 바꾸는 일이면 아래 절차를 건너뛴다. 바꾸고, `ffprobe`로 결과를 재고, 전후의 크기와 프레임 수를 잰 명령과 함께 두세 줄로 답한다.

## 1. 원본을 쓴다

새 원본은 결과물 옆(예: `docs/media/`)에 두고, 이미 있는 원본은 그 자리에서 고친다. 임시 디렉터리에는 렌더링 중간 파일만 둔다. 화면에 보여 주는 값과 문구(옵션, 수치, 출력, 제품 설명)는 소스(코드, README)에서 가져오고, 그 출처(파일과 줄, 실행한 명령)를 답에 적는다. 소스에 없는 주장(출시 여부, 가격, 고객 수, 비교)은 쓰지 않는다.

- 터미널 데모는 2절의 VHS tape로 쓴다.
- 웹 앱 화면은 실제 앱을 띄워 Playwright로 찍는다. 동작마다 그 결과(열린 대화상자, 바뀐 속성)를 `waitFor`로 기다리거나 확인해서, 흐름이 깨지면 렌더링이 틀린 화면을 담지 않고 실패하게 한다.
- 그림과 도표가 움직이는 애니메이션은 프레임 번호 하나로 화면 전체가 정해지는 스크립트로 쓴다. 프레임 `i`는 시각 `i / fps`에서 계산한 상태만 그린다. 벽시계, 타이머, 시드 없는 난수, 네트워크를 읽으면 같은 원본이 다른 영상을 낸다. 장비에 이미 있는 도구(ffmpeg, Playwright의 Chromium)로 그리고, 새 의존성을 들여야 하면 묻는다.

완료 기준: 원본이 작업 공간에 있고, 원본을 한 번 실행하면 결과물이 그 경로에 생긴다.

## 2. 터미널 데모는 VHS로 녹화한다

기준 판은 2.0.0(2026-12-04)이다. CI의 `charmbracelet/vhs-action@v3`가 2.0.0 이상만 설치하기 때문이다. 0.12.1도 같은 tape를 렌더링하고 `Wait+Screen`의 성공과 실패가 같았지만 그림은 다르므로, `vhs --version`을 실행해 판을 답에 적는다. `vhs`가 PATH에 없으면 설치하거나 이미지를 받지 않고, 렌더링 명령과 아직 렌더링하지 않았다는 사실을 답에 적는다.

```tape
Output docs/media/demo.gif

Set Shell "bash"
Set FontSize 18
Set Width 960
Set Height 420
Set CursorBlink false

Hide
Type `[ -d "$DEMO" ] || exit 1; export REPO=$PWD HOME=$DEMO XDG_CONFIG_HOME=$DEMO/.config XDG_DATA_HOME=$DEMO/.local/share XDG_STATE_HOME=$DEMO/.local/state XDG_CACHE_HOME=$DEMO/.cache && unset XDG_CONFIG_DIRS XDG_DATA_DIRS XDG_RUNTIME_DIR CLAUDE_CONFIG_DIR CODEX_HOME && cd "$DEMO" && clear`
Enter
Show

Type "tool init"
Enter
Wait+Screen /(?m)^created .*config\.json/
Sleep 2s
```

```bash
(DEMO=$(mktemp -d) || exit; export DEMO; trap 'find "$DEMO" -type d -exec chmod u+rwx -- {} \; ; rm -rf -- "$DEMO" || exit 1' EXIT; vhs docs/media/demo.tape)
```

- **격리:** 렌더링은 위의 `bash` 블록 하나로 한다. 이 명령이 `mktemp -d`로 디렉터리를 만들어 `DEMO`로 넘기고, 렌더링이 성공하든 실패하든 그 디렉터리를 지운다. 데모가 읽기 전용 디렉터리를 만들어도 지우고, 지우지 못하면 종료 코드 1을 돌려준다. 권한은 디렉터리에만 준다. 파일은 로컬 `git clone`처럼 `DEMO` 밖의 원본과 하드 링크로 이어져 있을 수 있기 때문이다. 기다림이 실패하면 VHS는 tape의 나머지를 실행하지 않고 끝나므로 tape 안에서는 정리할 수 없다. tape는 `DEMO`가 없으면 셸을 끝내서 실제 `HOME`으로 아무것도 실행하지 않는다. `HOME`, `XDG_*`, 도구별 설정 경로 변수는 그 디렉터리 안으로 돌리고, 상속된 XDG 검색 경로는 비운다.
- **기다림:** 출력이 나와야 하는 명령마다 `Enter` 뒤에 `Wait+Screen /(?m)^<그 출력 줄>/`을 둔다. `Wait+Screen`은 화면 어디에서든 맞으면 통과하므로, 정규식에는 그 명령만 내는 값을 넣어 앞 명령의 출력과 맞지 않게 한다. 기다린 출력이 제한 시간(기본 15초, `Set WaitTimeout`) 안에 나오지 않으면 `vhs`가 `recording failed`와 종료 코드 1로 끝난다. 줄 머리(`^`)에 고정해야 프롬프트 뒤에 입력한 명령 줄과 맞지 않는다. 줄 끝(`$`)은 붙이지 않는다. 붙이면 출력이 나와도 맞지 않는다.
- **검사:** 이 기다림이 데모의 검사다. 기다린 줄이 나오지 않으면 렌더링이 실패하고, 그 밖의 변화(줄이 늘거나 색이 바뀜)는 잡지 못한다. GIF 바이트와 `.txt` 출력은 비교하지 않는다. 0.12.1에서 같은 tape의 GIF는 렌더링할 때마다 달랐고, `.txt`는 명령 직후의 화면을 찍어 출력 시점에 따라 달랐다. CI에 붙일 때는 `charmbracelet/vhs-action@v3`를 `path` 없이 써서 VHS 2.0.0 이상을 설치만 하고, 같은 렌더링 명령을 실행한다. 데모 명령이 CI에서 실행되게 준비한다. GIF는 다시 렌더링해 커밋하거나 artifact로 올려 사람이 본다.
- **화면:** 데모 출력은 한 화면에 들어가게 줄인다. `Set`은 모두 첫 동작 앞에 둔다. 첫 동작 뒤의 `Set`은 대부분 경고와 함께 무시된다. `/`로 시작하는 `Output` 경로는 따옴표로 감싼다. 텍스트 `Output`은 처음 하나만 쓰인다.
- **공개:** GIF는 저장소나 PR에 직접 올린다. `vhs publish`(`-p`, `VHS_PUBLISH=true`)는 GIF를 공개 URL에 올리고 SSH 키를 만들고, `vhs serve`는 남의 tape를 이 장비에서 실행하며, `vhs record`는 비밀값을 포함한 키 입력을 기록하므로 쓰지 않는다.

완료 기준: tape의 마지막 출력 뒤에 `Wait+Screen`이 있고, 위의 렌더링 명령이 종료 코드 0으로 결과물을 만들었으며 `DEMO` 디렉터리가 남지 않았다.

## 3. 측정하고 보인다

`ffprobe`로 코덱, 픽셀 형식, 길이, 폭·높이, fps, 프레임 수, 오디오 스트림 유무를 재고 파일 크기를 잰다. 요청이나 목적지의 한계(GitHub 첨부는 GIF 10MB, 영상은 무료 플랜 10MB·유료 플랜 100MB)를 넘으면 원본을 고쳐 다시 렌더링한다.

소리가 있으면 `ffmpeg -nostats -i out.mp4 -map 0:a -af ebur128=peak=true -f null -`로 통합 음량(`I`, LUFS)과 true peak를 재고, true peak를 −1 dBTP 이하로 맞춘다. `ebur128`은 true peak를 `True peak:` 아래에 dBFS 단위로 출력한다. 소리는 Gemini에게 판단을 맡기지 않는다. `agy`의 `read_file`은 오디오를 받았다고 답하면서도 시험음의 높이, 개수, 시각을 지어냈다. 소리의 모양을 보여야 하면 `showspectrumpic`으로 그린 스펙트로그램 이미지를 보인다.

그다음 실제 홈 경로·사용자 이름·토큰처럼 공개되면 안 되는 문자열이 화면에 나올 수 있는지 원본에서 확인한다. 코드로 그린 애니메이션은 원본이 그리는 문자열 전체를, VHS 데모는 화면에 보이는 `Type` 입력과 데모 명령이 출력하는 값(토큰, 계정, 격리 밖의 경로)을 본다. 첫 프레임, 마지막 프레임, 장면마다 한 장도 직접 본다. 그런 문자열이 있으면 원본을 고쳐 다시 렌더링하고, 없는 결과물만 영상을 볼 수 있는 Gemini에게 보인다. `agy`의 `read_file`은 MP4를 1초에 한 장씩 프레임으로 넘기지만, GIF는 첫 프레임 한 장만 넘긴다. 그래서 GIF는 MP4로 바꿔서 보인다. 1초보다 짧은 장면을 보아야 하면 `setpts=4*PTS`로 늦춘 사본을 보이고 시각을 4로 나눈다.

```bash
ffmpeg -v error -y -i demo.gif -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" "$REVIEW_DIR/demo.mp4"
agy --model gemini-4-neon-high --mode plan --add-dir "$REVIEW_DIR" --print-timeout 600s -p="$(cat "$REVIEW_DIR/prompt.md")"
```

`prompt.md`에는 영상 경로, 보여 주려는 것, 1절에서 소스로 확인한 값을 적고 아래를 묻는다.

- 장면마다 시작·끝 시각과 화면의 문구를 그대로 적는다.
- 소스의 값과 다르게 보이는 값, 잘리거나 겹치거나 읽기 어려운 글자, 마지막 프레임이 결과를 보여 주는지, 실제 홈 경로·사용자 이름·토큰처럼 공개되면 안 되는 문자열을 찾는다.
- 지적은 `t=<초> · <위치> · <문제> → <고칠 것>` 한 줄로 쓰고 P0(틀린 값, 잘림, 노출)과 P1(그 밖)으로 나눈다.

검토자의 지적은 받은 `t=` 줄 그대로 답에 옮기되, 공개되면 안 되는 값은 가린다. P0이 남아 있으면 원본을 고쳐 다시 렌더링하고 다시 보인다. 회차는 셋까지 돌리고, 그 뒤에도 남은 지적은 답에 옮긴다. `agy`가 없거나 실패하면 프레임을 직접 뽑아 보고, 영상 모델이 보지 않았다고 답에 적는다.

완료 기준: 측정값이 한계 안에 있고, 마지막 검토에 P0이 없거나 남은 P0이 답에 있다.

## 4. 웹페이지에 넣는다

웹페이지에 넣는 영상은 소리 트랙 없이 WebM(VP9)과 MP4(H.264), 포스터 이미지로 낸다. 브라우저는 처음 재생할 수 있는 `<source>`를 쓰므로 WebM을 앞에 둔다. MP4는 `+faststart`로 인덱스를 앞에 둬서 다 받기 전에 재생되게 한다.

```bash
ffmpeg -v error -y -i render.mp4 -an -c:v libvpx-vp9 -pix_fmt yuv420p -b:v 0 -crf 41 -row-mt 1 clip.webm
ffmpeg -v error -y -i render.mp4 -an -c:v libx264 -pix_fmt yuv420p -crf 23 -movflags +faststart -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" clip.mp4
ffmpeg -v error -y -ss <결과가 보이는 초> -i clip.mp4 -frames:v 1 -q:v 3 clip-poster.jpg
```

Chrome과 Safari는 `muted` 영상의 자동 재생을 허용하고, iPhone은 `playsinline`이 있어야 페이지 안에서 재생한다. 5초보다 길게 저절로 움직이는 영상에는 멈출 수단을 둔다(WCAG 2.2.2). `prefers-reduced-motion: reduce`이면 재생하지 않고 포스터만 보이므로, 포스터는 영상이 보여 주려는 결과가 담긴 프레임에서 뽑는다. 버튼 문구는 페이지의 언어로 쓴다.

```html
<video class="clip" muted loop playsinline preload="metadata" poster="clip-poster.jpg">
  <source src="clip.webm" type="video/webm">
  <source src="clip.mp4" type="video/mp4">
</video>
<button type="button" class="clip-toggle">Play</button>
<script type="module">
  const video = document.querySelector(".clip");
  const toggle = document.querySelector(".clip-toggle");
  const show = () => { toggle.textContent = video.paused ? "Play" : "Pause"; };
  video.addEventListener("play", show);
  video.addEventListener("pause", show);
  toggle.addEventListener("click", () => (video.paused ? video.play() : video.pause()));
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) video.play().catch(show);
</script>
```

완료 기준: 세 파일이 원본 옆에 있고, `ffprobe`가 두 영상에서 오디오 스트림을 찾지 못하며, 마크업이 파일에 있거나 답에 실려 있다.

## 5. 보고한다

답의 첫머리에 결과물을 둔다.

```markdown
<결과물 경로> (<형식>, <길이>s, <폭>×<높이>, <fps>fps, <크기>)
원본: <경로>, 다시 만들기: `<명령>` (VHS <판>)

측정한 것: <ffprobe 값, 렌더링 종료 코드, 크기 한계 대조>
소리: 통합 <I> LUFS, true peak <값> dBTP (`ebur128=peak=true`)
본 것: t=<초> <관찰> (<본 모델 이름, 또는 직접 본 프레임>)
보지 못한 것: <소리, 1초보다 짧은 장면, 실행하지 못한 렌더링>
```
