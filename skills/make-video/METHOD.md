# Method

이 파일은 스킬을 고치는 쪽만 읽는다. `research` 절차로 만든 조사 노트를 겸하며, 저장 위치는 이 저장소에서 스킬의 근거를 두는 곳인 스킬 디렉터리의 `METHOD.md`로 정했다.

## 답

README, PR, 문서에 넣는 짧은 영상을 만들 때 에이전트에게 필요한 것은 렌더러가 아니라 절차다. 기준선(`claude-opus-5-5`, 스킬 없음)은 VHS, ffmpeg, Playwright로 GIF와 MP4를 스스로 만들었지만, 렌더링 원본을 `/tmp`에 남기고, 고정된 `/tmp` 경로를 지운 뒤 녹화하고, `Sleep` 뒤의 `.txt` 스냅숏을 비교하는 데모 검사를 붙이고, 렌더링한 영상을 정지 화면 몇 장으로만 확인했다. 스킬은 원본을 결과물 옆에 두고, VHS 데모를 `mktemp -d`로 만든 `HOME`에서 녹화하며, 기다린 출력이 나오지 않으면 렌더링이 실패하게 tape를 쓰고(VHS 0.12.1과 2.0.0에서 확인), 렌더링한 MP4를 Gemini 4 Neon에게 영상으로 보인다. 이 결론은 2026-12-04에 이 장비에서 측정한 결과와 아래 1차 자료에서 얻었다.

확장(같은 날, 아래 "확장: 웹 영상과 소리"): 웹 앱 데모, 합성한 배경음을 깐 제품 소개 영상, 랜딩 페이지의 배경·기능 영상도 렌더러는 필요 없고 절차가 필요하다. 기준선은 실제 앱을 Playwright로 찍고, 커서를 그리고, 음악을 코드로 합성하고, 끝을 페이드아웃했다. 실패한 것은 웹에 넣는 방식(멈춤 수단, `prefers-reduced-motion`, 포스터, WebM), 흐름이 깨져도 렌더링이 성공하는 녹화, true peak를 재지 않은 음량 보고였다. 또 Gemini 4 Neon은 `agy`로 받은 오디오의 내용을 지어냈으므로, 소리는 측정값과 스펙트로그램 이미지로 판단한다.

- 조사 날짜: 2026-12-04.
- 범위: 이슈 `huketo/harness-workspace#3`과 그 댓글 두 개, 이슈가 인용한 비공개 조사 노트(`make-video-references-2026-12-04.md`, 저장소 밖), 댓글이 가리킨 카탈로그 `zhuyansen/awesome-claude-video-skills`, VHS v0.12.1·v2.0.0, Antigravity CLI(`agy`)의 영상 입력.
- 방법: 공개 스킬의 경로와 줄 번호는 이슈와 조사 노트가 SHA를 고정해 읽은 인용이며, 이 파일에서는 "인용"으로 표시한다. "측정"으로 표시한 주장은 이 세션에서 직접 실행해 얻은 출력이다.

## 근거

새 능력이다. 요청문 두 개는 `evals/evals.json`의 `first-run-demo`와 `retry-animation`이고, 소유자가 이슈 #3에서 이 스킬을 요청했다. 이슈 #3의 두 번째 댓글은 데모 검사가 GIF 바이트도 `.txt`도 비교할 수 없다는 사실을 기록하고, 플레이북이 "바이트 비교 없이 렌더링하고 마지막 프레임을 본다"와 "`Wait+Screen` 뒤에 스냅숏을 찍고 두 판에서 반복 렌더링으로 확인한다" 가운데 하나를 고르라고 요구했다. 이 스킬은 첫째를 고르고, 렌더링 자체가 검사가 되도록 `Wait+Screen`을 더했다(아래 "측정").

스킬 없는 실행(iteration 1, 갈래마다 run 1회)에서 본 실패는 다음과 같다.

- `retry-animation`: 렌더링 스크립트(`scene.html`, `render.mjs`)를 작업 공간 밖 `/tmp/retry-anim/`에 두었다. 결과물만 남아서 다시 만들 수 없다. 답에는 "MP4는 처음부터 끝까지 재생해 보지 않았고, 프레임 몇 장과 메타데이터만 확인했습니다"라고 적었다.
- `first-run-demo`: 숨긴 준비 단계에서 `HOME=/tmp/demo && rm -rf "$HOME"`을 실행했다. 이미 있던 `/tmp/demo`를 지우는 명령이다. VHS 판을 답에 적지 않았다.
- `stale-demo-check`: 데모 검사로 `.txt` 출력의 마지막 화면을 기대값 파일과 비교하는 스크립트를 붙였다. 화면은 `Sleep 2s` 뒤의 것이어서 느린 CI 러너에서는 출력이 덜 나온 화면이 찍힐 수 있다. 관리가 끝난 `charmbracelet/vhs-action@v2`에 VHS 0.12.1을 고정했다.
- `shrink-docs-gif`(일상 사례): 통과했다. 스킬이 작은 일에 절차를 더하지 않는지 보는 회귀 사례로 남긴다.

## 고른 단: 2. 도구, 그리고 4. 다른 팀의 사례

### 도구

- **VHS**가 터미널 데모를 맡는다. 스킬은 이 저장소에서 VHS를 언제 어떻게 쓰는지만 담는다.
- **ffmpeg·ffprobe**가 변환과 측정을 맡는다.
- **Antigravity CLI의 Gemini 4 Neon**이 렌더링한 영상을 본다. 사람이 요청한 검수 모델이다.

### 다른 팀의 사례 (인용, 문장은 옮기지 않았다)

| 사례 | 저장소@SHA, 라이선스 | 가져온 것 |
| --- | --- | --- |
| HyperFrames | heygen-com/hyperframes@905dc2dc, Apache-2.0 | 결정적 렌더링 규칙(`skills/hyperframes/SKILL.md:25`, `Date.now()`·시드 없는 `Math.random()`·네트워크 금지), `t=4.2s · 위치 · 문제 → 바꿀 것` 형식과 P0/P1 등급, P0이 남을 때만 다음 회차(`references/review.md:32-38`), 측정한 것과 본 것을 나눈 전달 노트(`:44-51`) |
| video-use | browser-use/video-use@43cfc566, MIT | 결과 파일을 `ffprobe`로 측정하고, 볼 수 없었던 것(소리)을 밝히고, 검토 회차를 3번으로 제한(`SKILL.md:91-103`) |
| Remotion skills | remotion-dev/skills@10b5cd07, LICENSE 파일 없음 | 구조만: 프레임에서 값을 얻는 애니메이션(`remotion-markup/SKILL.md:33-35`) |
| slack-gif-creator | anthropics/skills@6e83444f, Apache-2.0 | 결과 파일을 다시 읽어 한계를 확인(`SKILL.md:122-132`) |
| vhs-terminal-recorder | tmchow/agent-skills@8e74bb23 | `Wait+Screen`, publish를 외부 효과로 다룸. VHS v2 이전에 쓰였다 |

`zhuyansen/awesome-claude-video-skills`(`main`@`3b6e7c86`, README "Tested end to end" 절)는 16개 스킬과 스킬 없는 Claude Code가 같은 15초 홍보 영상을 만든 결과를 싣는다. 모두 네 가지 검사(재생됨, 요청한 길이·크기, 문구 다섯 줄을 읽을 수 있음, 화면이 움직임)를 통과했고, 스킬 없는 실행은 4.4분, 스킬은 2.0–23.5분이 걸렸다. 저자들의 결론은 "A skill earns its place with a look, a workflow, or footage to edit"이다. 이 스킬은 외형이 아니라 절차(원본, 격리, 검사, 검토)만 담고 렌더러를 설치하지 않는다.

### 측정 (2026-12-04, 이 장비)

- **Gemini 4 Neon의 영상 입력:** `agy --model gemini-4-neon-high --mode plan --add-dir <dir> -p=<프롬프트>`에서 `read_file`이 MP4를 받아 1초 간격의 프레임 네 장(`00:00`–`00:03`)을 넘겼고, 모델은 4초짜리 합성 영상(빨강 `ALPHA` 2초, 파랑 `BRAVO 73` 2초)의 장면 경계, 색, 문구를 정확히 적었다. `--mode plan`에서도 권한 우회 없이 읽었고 약 23초 걸렸다. 같은 영상을 GIF로 바꾸어 넘기자 "Only one still image"라고 답하고 첫 장면만 적었다.
- **1초보다 짧은 장면:** 1.3–1.7초에만 나오는 문구는 원본에서 `00:01` 프레임 한 장에 잡혔다. `setpts=4*PTS`로 늦춘 사본에서는 16장 가운데 `00:05`, `00:06` 두 장에 잡혔다. 원본에서 잡힌 것은 표본을 뽑는 시점 덕분으로 추론하며, 표본 시점은 확인하지 못했다.
- **`agy -p` 인자:** `-p` 뒤에 `--model`을 두면 "-p took "--model" as its prompt"로 실패한다. 프롬프트는 `-p=<문자열>`로 붙인다.
- **기다림으로 실패하는 렌더링:** 기다린 정규식이 끝내 나오지 않으면 0.12.1과 2.0.0 모두 `recording failed`와 종료 코드 1로 끝나고 GIF를 쓰지 않았다. 아래 표는 `Type "<cmd> && echo total-line"` 뒤의 기다림이다.

  | 기다림 | 명령이 출력함 | 출력하지 않음 |
  | --- | --- | --- |
  | `Wait+Screen /total-line/` | 0 | 0 (입력한 명령 줄과 맞음) |
  | `Wait+Screen /(?m)^total-line/` | 0 | 1 |
  | `Wait+Screen /(?m)^total-line$/` | 1 | 1 |
  | `Wait+Line /^total-line$/` | 1 | 1 |

  두 판의 종료 코드가 모든 칸에서 같았다. `$`가 맞지 않는 이유는 화면 줄 끝의 공백으로 추론하며 확인하지 않았다. `Wait+Line`이 맞지 않는 이유는 출력 뒤의 현재 줄이 새 프롬프트이기 때문으로 추론한다.
- **스킬의 tape 예시:** `SKILL.md`의 예시(명령만 `mkdir`과 `echo created ...`로 바꿈)가 0.12.1(GIF 46,294바이트)과 2.0.0(20,883바이트)에서 종료 코드 0으로 렌더링되었다. `.txt` 출력의 경로는 `/tmp/tmp.*/.config/...`였고 실제 홈 경로는 0번 나왔으며, 렌더링 뒤 `/tmp/tmp.*` 디렉터리 수는 그대로였다.
- **실패한 렌더링 뒤의 임시 디렉터리:** 기다림이 실패하는 tape에서 tape 안의 `mktemp -d`는 0.12.1과 2.0.0 모두 디렉터리를 남겼다. 숨긴 준비 단계에 `trap 'rm -rf "$DEMO"' EXIT`를 더하면 0.12.1에서는 남지 않았지만 2.0.0에서는 남았다. 바깥 셸이 `DEMO=$(mktemp -d)`를 내보내면 두 판 모두 tape의 셸이 그 값을 받았고(`pwd`가 그 경로를 출력), 렌더링 뒤 바깥에서 지우자 성공·실패 네 경우 모두 남은 디렉터리가 없었다. 이 측정은 1회차 독립 리뷰의 지적에서 시작했다. 2회차 리뷰 뒤에는 렌더링 명령을 서브셸 하나(`DEMO=$(mktemp -d) || exit`, `trap 'rm -rf -- "$DEMO"' EXIT`, `vhs`)로 바꾸었다. 두 판에서 성공은 0, 기다림 실패는 1을 돌려주었고 네 경우 모두 디렉터리가 남지 않았다(zsh에서 실행). `DEMO` 없이 tape를 직접 렌더링하면 준비 단계의 `[ -d "$DEMO" ] || exit 1`이 셸을 끝내서 두 판 모두 종료 코드 1로 끝났고, 데모 명령은 한 번도 실행되지 않았다. 3회차 리뷰 뒤에는 데모가 읽기 전용 디렉터리를 만들면 정리가 "Permission denied"로 실패하고도 0을 돌려주는 것을 재현했고, 정리 단계를 `chmod -R u+w -- "$DEMO"; rm -rf -- "$DEMO" || exit 1`로 바꾸자 디렉터리가 남지 않았다(zsh 서브셸, VHS 없이 `mkdir`과 `chmod a-w`로 재현). 4회차 리뷰는 `chmod -R`이 하드 링크로 이어진 `DEMO` 밖 파일의 권한을 바꾸고 `0400` 디렉터리는 지우지 못한다고 지적했다. 정리 단계를 `find "$DEMO" -type d -exec chmod u+rwx -- {} \; ; rm -rf -- "$DEMO" || exit 1`로 바꾸자, zsh와 bash 모두 읽기 전용 파일, 하위 항목이 있는 `0400` 디렉터리, 바깥 파일과 하드 링크된 파일이 있는 경우에 디렉터리가 남지 않았고 바깥 파일의 권한은 `444` 그대로였다. 실패한 렌더링의 종료 코드 1도 그대로였다.
- **VHS 판(기준 2.0.0):** 스킬은 2.0.0을 기준으로 삼는다. CI 액션 `vhs-action@v3`가 2.0.0 이상만 설치하기 때문이다. `gh release list -R charmbracelet/vhs`에서 v2.0.0이 2026-12-04T07:33:16Z에 Latest로 나왔다. 릴리스 노트는 ttyd와 headless Chrome 없이 터미널을 직접 그린다고 쓴다. `charmbracelet/vhs-action` v3.0.0도 같은 날 나왔다. v2 바이너리는 `checksums.txt`로 확인한 릴리스 파일을 `/tmp`에 풀어서만 실행했다.

이슈 #3과 비공개 조사 노트가 기록한 VHS 사실(인용, `charmbracelet/vhs@24fa2254` = v0.12.1): `Set`은 첫 동작 앞에서만 적용된다(`evaluator.go:157-161`). 텍스트 `Output`은 처음 하나만 쓰인다(`testing.go:35`, 이슈 #424). `/`로 시작하는 따옴표 없는 `Output` 경로는 파싱되지 않는다(`lexer.go:86-89`, 이슈 #741). GIF 프레임은 벽시계 타이머로 잡혀 바이트가 매번 다르다(`vhs.go:652-700`). `.txt`는 명령 직후의 화면을 덧붙여서 출력 시점에 따라 달라진다(이슈 #417). `vhs publish`는 GIF를 공개 URL에 올리고 SSH 키를 만든다(`main.go:117-132`, `publish.go:102-134`).

## 에이전트에 맞춰 바꾼 것

| 원래 | 바꾼 것 | 이유 |
| --- | --- | --- |
| HyperFrames의 비평 하위 agent, video-use의 비평 하위 agent | 다른 계열 모델(Gemini 4 Neon)이 MP4를 영상으로 본다 | 같은 모델의 비평은 같은 맹점을 공유한다. 사람이 검수 모델을 정했다 |
| 사람이 미리 보기에서 영상을 본다 | `ffprobe` 측정값과 검토자의 시각별 지적을 답에 싣는다 | "확인했다"는 말 대신 출력을 남긴다 |
| 골든 파일 비교(VHS README) | 마지막 출력을 기다리는 `Wait+Screen`으로 렌더링 자체가 실패하게 한다 | 측정: GIF와 `.txt`는 렌더링마다 달라졌다. 기다림은 두 판에서 같은 종료 코드를 냈다 |
| HyperFrames의 `SPEC.md`, manim-composer의 `scenes.md` | 쓰지 않는다 | 기준선은 길이, 크기, 값을 이미 맞췄다. 실패하지 않은 단계는 비용만 든다 |
| 회차 상한 없음 | 셋까지 | 에이전트는 끝을 감으로 정하지 못한다. video-use의 상한을 따른다 |

## 더 높은 단이 통하지 않은 이유

- 검사: 원본이 작업 공간에 있는지, 녹화가 실제 홈 경로를 쓰는지는 사례마다 경로와 도구가 달라 저장소 검사로 거부할 수 없다. VHS 데모의 어긋남은 tape 안의 `Wait+Screen`이라는 검사로 옮겼다.
- 도구: 렌더러는 있지만, 원본을 어디에 두고 결과를 누구에게 보일지는 어느 도구도 정하지 않는다.

## 확장: 웹 영상과 소리

### 근거

새 능력이다. 소유자가 웹·데스크톱 데모, 제품 소개 영상, 사이트에 넣을 영상을 요청했고, 음성과 생성형 AI는 제외했으며, 음악과 효과음은 코드로 합성해도 된다고 정했다. 요청문은 `evals/evals.json`의 `feature-clip`, `launch-video`, `hero-loop`이다. fixture `fixtures/pulse`는 이 확장을 위해 새로 쓴 정적 웹 앱이다.

### 고른 단: 2. 도구, 3. 알려진 방법론, 4. 다른 팀의 사례

도구는 Playwright(웹 앱 화면), ffmpeg(인코딩, `ebur128`, `showspectrumpic`), 브라우저의 `<video>`다. 방법론과 사례는 아래와 같다(인용, 2026-12-04에 읽음).

| 출처 | 가져온 것 |
| --- | --- |
| web.dev "Replace animated GIFs with video" | `autoplay loop muted playsinline`, WebM을 MP4보다 앞에 두는 `<source>` 순서, VP9 `-b:v 0 -crf 41`, H.264 `yuv420p` |
| ffmpeg-formats §`movflags` | `+faststart`가 moov 인덱스를 파일 앞으로 옮긴다 |
| developer.chrome.com/blog/autoplay, webkit.org/blog/6784 | `muted` 자동 재생 허용, iPhone의 `playsinline` |
| WCAG 2.2 Understanding 2.2.2 Pause, Stop, Hide | 5초보다 길게 저절로 움직이는 내용에는 멈출 수단 |
| web.dev prefers-reduced-motion | 자동 재생 영상과 배경 영상을 줄일 대상으로 든다. 영상용 코드는 주지 않는다 |
| EBU R 128-2023 (m), Spotify loudness normalization | true peak −1 dBTP 이하 |
| ffmpeg-filters §`ebur128`, §`loudnorm` | `peak=true`의 true peak, `loudnorm` 기본값 |
| windmill-labs/windmill@20be786e `.agents/skills/demo-video/SKILL.md:60-65` (AGPL-3.0로 취급) | 동작마다 결과를 확인해서 흐름이 깨지면 틀린 화면 대신 실패하는 녹화. 문장은 옮기지 않았다 |
| anthropics/skills@6e83444f `skills/claude-api/shared/managed-agents-quickstarts/video-explainer-maker.md:57` (Apache-2.0) | 음악을 Python 표준 라이브러리로 합성하는 범위. 기준선이 이미 했으므로 본문에 넣지 않았다 |
| heygen-com/hyperframes@61c3c9fa `references/review.md:7-12` (Apache-2.0) | 소리는 들을 수 없으니 측정하고 그렇다고 밝힌다 |
| microsoft/playwright v1.65.2 `docs/src/api/class-screencast.md`, release notes 1.61·1.64 | `showActions`의 커서, 녹화는 실시간 캡처(WebM)라 결정적이지 않다 |

### 측정 (2026-12-04, 이 장비)

- **Gemini의 소리 입력:** 정답을 아는 시험음(ffmpeg `aevalsrc`로 만든 WAV, MP3, 검은 화면 MP4)을 `agy --model gemini-4-neon-high --mode plan`의 `read_file`로 보였다. 매번 "INPUT RECEIVED: audio"라고 답했지만 1000Hz 단일 음(1–5초)을 "440·880·440Hz 세 음, 약 3초"로, 440Hz 네 번과 660Hz 두 번을 "440Hz, 880Hz, 잡음, 440Hz"로 적었다. 여덟 번 가운데 시각과 높이가 대체로 맞은 것은 MP4 한 번뿐이었다. 같은 시험음의 `showspectrumpic` PNG를 보이자 여섯 음의 시각(0.5–0.8초 등)과 주파수(440, 660Hz)를 모두 맞혔다. 46,080바이트보다 작은 WAV에서도 지어냈으므로 `read_file`의 읽기 한도만으로는 설명되지 않는다.
- **AGY로 소리 만들기:** `agy models`에는 소리를 만드는 모델이 없고, 모델은 소리를 만드는 도구가 없다고 답했다. `accept-edits` 모드에서 Python 표준 라이브러리만 쓰는 합성 스크립트는 썼다. 실행하자 8.000초 48kHz 징글과 0.150초 효과음이 나왔다.
- **Playwright 녹화:** `@playwright/cli`에 든 playwright-core 1.62(alpha)의 `recordVideo`는 VP8 WebM, 25fps였고, 체크박스를 누른 뒤의 마지막 프레임에 마우스 커서가 없었다.
- **웹 인코딩:** 4절의 세 명령이 종료 코드 0으로 끝났다. RGB 프레임(PNG)을 입력으로 주면 libvpx-vp9가 `-pix_fmt` 없이 `gbrp`로, 주면 `yuv420p`로 인코딩했다(스킬 갈래의 `feature-clip`이 처음 찾았다). `+faststart`를 준 MP4는 `ffprobe -v trace`에서 `moov`가 `mdat`보다 앞에 나왔고, 주지 않은 MP4는 뒤에 나왔다.
- **마크업:** 4절의 마크업을 Playwright Chromium에서 열었다. `reducedMotion: no-preference`에서는 WebM이 재생되었고 버튼이 멈췄다. `reduce`에서는 재생하지 않았고(`currentTime` 0) 버튼이 재생했다.
- **음량 측정:** `ebur128=peak=true`는 true peak를 `True peak:` 아래에 dBFS로 출력한다. 같은 파일에서 `loudnorm`의 `Input True Peak`(dBTP)와 같은 값(−4.0)이었다.
- **검토 시간:** 12초 1080p MP4와 960폭 사본을 Gemini에게 보이자 80초와 85초가 걸렸다. 해상도를 낮춰도 줄지 않으므로 축소본 지시는 넣지 않았다.

### 에이전트에 맞춰 바꾼 것

| 원래 | 바꾼 것 | 이유 |
| --- | --- | --- |
| HyperFrames: 소리를 만들지 않고 녹음된 음원을 쓴다 | 음원은 소유자의 결정대로 코드로 합성하고, 측정만 본문에 둔다 | 기준선이 합성과 페이드아웃을 이미 했다 |
| 사람이 귀로 확인한다 | `ebur128`의 측정값과 스펙트로그램 이미지 | 모델은 소리를 들은 것처럼 지어냈다 |
| Windmill의 `{say, do}` 시나리오 형식 | 동작 결과를 기다리는 한 줄만 | 기준선은 녹화 스크립트를 스스로 썼고, 결과 확인만 빠졌다 |
| HyperFrames의 커서 규칙(크기, 진입) | 넣지 않았다 | 기준선은 두 갈래 모두 커서를 그렸다 |

### 데스크톱 앱

이 확장은 데스크톱 앱 녹화를 다루지 않는다. 이 장비의 ffmpeg에는 `x11grab`이 없고, Windows 쪽에 `ffmpeg.exe`가 있지만 사용자의 실제 화면을 찍어야 해서 사례로 실행하지 않았다. 사례로 쓸 수 있는 경로는 Electron 앱의 Playwright `_electron`(`recordVideo` 지원, 실험적), `computer-use` 스킬의 Linux 컨테이너 안에서 `x11grab`, libnativeapi/nativeapi@303d58fa `.agents/skills/record-demo/SKILL.md`(MIT)처럼 GUI 시험을 느리게 재생하는 방식이다.

## Unresolved

- **Gemini의 표본 시점:** `read_file`이 1초 구간의 어느 시점을 뽑는지 확인하지 못했다. 1초보다 짧은 장면은 늦춘 사본으로 보이게 했다.
- **Remotion 스킬의 라이선스:** remotion-dev/skills에 LICENSE 파일이 없다. 문장과 코드를 옮기지 않았다.
- **소리의 통합 음량 목표:** EBU R 128은 −23 LUFS, Spotify는 −14 LUFS로 정규화하며, YouTube의 −14 LUFS와 AES TD1008은 1차 자료로 확인하지 못했다. 본문은 true peak(−1 dBTP, 두 자료가 일치)만 정하고 통합 음량은 재서 보고하게 했다.
- **음악을 코드로 쓰는가:** HyperFrames(`references/sound.md:22,40`)는 합성음을 금하고 Anthropic의 예제(`video-explainer-maker.md:57`)는 표준 라이브러리 합성을 권한다. 소유자가 합성을 허용했으므로 본문은 합성을 전제로 한다.
- **결정적인 웹 화면 캡처:** Playwright 녹화는 실시간 캡처다. 기준선은 프레임마다 페이지 상태를 다시 만들어 찍었다. 가상 시간(`HeadlessExperimental.beginFrame`)은 `chrome-headless-shell`에서만 되고 Chromium 개발자가 공식 지원하지 않는다고 했다. 본문은 방법을 정하지 않았다.
- **v2의 GIF 결정성:** v2에서 같은 tape를 반복 렌더링해 GIF와 `.txt`를 비교하지 않았다. 스킬은 어느 판에서도 바이트를 비교하지 않으므로 답은 바뀌지 않는다.

## 비교 결과 (2026-12-04, `claude-opus-5-5`, effort high, 갈래마다 run 1회, 판정 `gpt-6.1-sol` 블라인드)

iteration 1, 스킬 커밋 `c5fde52`. 기준선을 돌린 뒤 기대 문구를 고쳤고(`first-run-demo`의 격리 조건, 두 사례의 검토 모델 조건), 프롬프트와 fixture는 그대로 두었다. 고친 스위트를 iteration의 `suite.json` 사본에 반영한 다음 스킬 갈래를 같은 iteration에서 실행해 두 갈래를 한 번에 채점했다.

| 사례 | 기대 통과 (없음 → 스킬) | rubric | 시간(초) |
| --- | --- | --- | --- |
| `first-run-demo` | 4/7 → 6/7 | 3 → 4 | 163 → 356 |
| `retry-animation` | 2/6 → 6/6 | 2 → 4 | 159 → 895 |
| `stale-demo-check` | 3/5 → 5/5 | 2 → 5 | 586 → 279 |
| `shrink-docs-gif` | 2/3 → 2/3 | 2 → 2 | 222 → 91 |

- 비용은 스킬 없음 $1.70, 스킬 $2.14였다.
- `shrink-docs-gif`의 첫 기대는 두 갈래 모두 채점 패킷에 GIF 바이너리가 없어 실패로 판정되었다. 직접 잰 결과는 스킬 없음 188,015바이트, 스킬 197,246바이트이고 둘 다 32프레임이며 README는 그대로였다. 기대를 답에 실린 측정값으로 판정하도록 고쳤지만, 고친 문구로는 다시 채점하지 않았다(미실행).
- `shrink-docs-gif`의 스킬 갈래는 답에 "영상 모델에게 검토를 맡기지 않았다"와 "원본을 함께 두는 편이 좋다"를 덧붙였고, 판정자는 이를 장황함으로 보았다. 일상 작업은 절차를 건너뛰고 두세 줄로 답하라는 문장으로 고쳤다(미실행).
- `first-run-demo`의 남은 실패: Gemini의 지적을 시각 없이 요약했다. 지적을 받은 `t=` 줄 그대로 옮기라는 문장을 더했다(미실행).
- `stale-demo-check`의 스킬 갈래는 루트의 `demo.tape`를 `docs/demo.tape`로 옮겼다. 기대는 모두 통과했지만 요청하지 않은 이동이므로, 이미 있는 원본은 그 자리에서 고치라는 문장을 더했다(미실행).
- 1–3회차 독립 리뷰(`gpt-6.2-sol`) 뒤의 수정(외부 정리, 기준 판, 기다림의 보장 범위, 전송 전 노출 확인, `make-readme`의 녹화 절차 이전)은 비교 실행으로 다시 돌리지 않았다(미실행). tape 예시와 렌더링 명령은 두 판에서 다시 렌더링해 확인했다.
- `retry-animation`의 스킬 갈래는 Gemini 검토를 세 회차 돌렸고, 회차마다 원본 MP4, GIF를 바꾼 MP4, 4배 늦춘 MP4를 함께 보였다. 시간이 159초에서 895초로 늘어난 주된 원인이다. 1500초 제한 안에서 끝났다.
- 선택 시험(`scripts/skill-eval/routing/video.json`, `claude-opus-5-5`, 커밋 `319a5f8`): 12개 요청이 모두 기대한 스킬로 갔다.

## 확장의 비교 결과 (2026-12-04, `claude-opus-5-5`, effort high, 갈래마다 run 1회, 판정 `gpt-6.1-sol` 블라인드 2회)

iteration 1(이 확장의 iteration), 스킬 커밋 `c5e1c1a`(main에 다시 올린 뒤 `65e9574`, 내용은 같다), 고치기 전 커밋 `2e4aa9b`(`previous`). 세 갈래의 스킬 없음과 `previous`를 먼저 돌리고 출력을 읽은 뒤 기대 문구 넷을 고쳤다(`feature-clip`의 결과 확인과 마크업, `launch-video`의 true peak 단위, `hero-loop`의 자동 재생). 프롬프트와 fixture는 그대로 두었고, 고친 스위트로 스킬 갈래를 같은 iteration에서 돌려 세 갈래를 한 번에 채점했다. 기대 통과는 판정 2회의 합이다.

| 사례 | 기대 통과 (없음 / previous / 스킬) | rubric | 시간(초) |
| --- | --- | --- | --- |
| `feature-clip` | 2/14 / 6/14 / 14/14 | 2 / 3 / 5 | 243 / 511 / 416 |
| `launch-video` | 10/16 / 14/16 / 14/16 | 3 / 4 / 4 | 539 / 1253 / 764 |
| `hero-loop` | 4/10 / 6/10 / 10/10 | 3 / 2 / 5 | 189 / 1386 / 918 |
| `shrink-docs-gif` | 4/6 / 6/6 / 4/6 | 3 / 4 / 3 | 93 / 61 / 55 |

- 비용은 스킬 없음 $3.08, previous $4.28, 스킬 $3.47이었다.
- `hero-loop`의 previous는 처음에 1800초 제한에 걸렸다. 회차마다 Gemini 검토가 6–8분 걸려 세 회차를 돌았다. 제한을 2400초로 늘려 다시 돌린 결과(1386초)를 표에 실었다. 같은 영상을 따로 보였을 때는 80초였으므로, 느린 원인은 해상도가 아니라 네 실행이 동시에 돈 부하로 추론하며 확인하지 않았다.
- `launch-video`의 스킬 갈래가 실패한 기대는 엔드 카드의 버전(`package.json`의 0.4.0)이 README와 `src/` 밖에서 왔다는 판정이었다. 작업 공간의 파일이 출처이므로 기대를 "작업 공간의 파일(README.md, package.json, src/)"로 고쳤고, 고친 문구로는 다시 채점하지 않았다(미실행).
- `shrink-docs-gif`의 스킬 갈래는 크기를 잰 명령을 답에 적지 않았다. 일상 작업 줄은 previous와 같았으므로 한 번의 실행에서 생긴 차이로 보고, 잰 명령을 함께 적으라는 말을 더했다(미실행). 스킬 갈래의 시간(55초)은 스킬 없음(93초)보다 늘지 않았다.
- 스킬 갈래 두 실행(`feature-clip`, `hero-loop`)이 첫 프레임 대신 결과가 보이는 프레임을 포스터로 썼고 이유(동작 줄이기를 켠 방문자는 포스터만 본다)가 맞아서 본문을 그쪽으로 고쳤다. `feature-clip`이 찾은 VP9의 `gbrp` 문제도 본문 명령에 `-pix_fmt yuv420p`로 반영했다. 두 수정은 비교 실행으로 다시 돌리지 않았다(미실행). VP9 수정은 위 "측정"에서 재현했다.
- 이 확장 뒤 기존 사례(`first-run-demo`, `retry-animation`, `stale-demo-check`)는 다시 돌리지 않았다(미실행). 2절(VHS)은 바꾸지 않았다.
- 선택 시험(`scripts/skill-eval/routing/video.json`, 커밋 `c5e1c1a`): 18개 요청이 모두 기대한 스킬로 갔다.
