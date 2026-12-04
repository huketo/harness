# Method

이 파일은 스킬을 고치는 쪽만 읽는다. `research` 절차로 만든 조사 노트를 겸하며, 저장 위치는 이 저장소에서 스킬의 근거를 두는 곳인 스킬 디렉터리의 `METHOD.md`로 정했다.

## 답

README, PR, 문서에 넣는 짧은 영상을 만들 때 에이전트에게 필요한 것은 렌더러가 아니라 절차다. 기준선(`claude-opus-5-5`, 스킬 없음)은 VHS, ffmpeg, Playwright로 GIF와 MP4를 스스로 만들었지만, 렌더링 원본을 `/tmp`에 남기고, 고정된 `/tmp` 경로를 지운 뒤 녹화하고, `Sleep` 뒤의 `.txt` 스냅숏을 비교하는 데모 검사를 붙이고, 렌더링한 영상을 정지 화면 몇 장으로만 확인했다. 스킬은 원본을 결과물 옆에 두고, VHS 데모를 `mktemp -d`로 만든 `HOME`에서 녹화하며, 기다린 출력이 나오지 않으면 렌더링이 실패하게 tape를 쓰고(VHS 0.12.1과 2.0.0에서 확인), 렌더링한 MP4를 Gemini 4 Neon에게 영상으로 보인다. 이 결론은 2026-12-04에 이 장비에서 측정한 결과와 아래 1차 자료에서 얻었다.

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

## Unresolved

- **Gemini의 표본 시점:** `read_file`이 1초 구간의 어느 시점을 뽑는지 확인하지 못했다. 1초보다 짧은 장면은 늦춘 사본으로 보이게 했다.
- **Remotion 스킬의 라이선스:** remotion-dev/skills에 LICENSE 파일이 없다. 문장과 코드를 옮기지 않았다.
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
