# Method

이 파일은 스킬을 고치는 쪽만 읽는다. `research` 절차로 만든 조사 노트를 겸하며, 저장 위치는 이 저장소에서 스킬의 근거를 두는 곳인 스킬 디렉터리의 `METHOD.md`로 정했다.

## 답

유튜브 영상을 조사할 때 `claude-opus-5-5` 같은 텍스트·정지이미지 중심 에이전트가 겪는 병목은 도구가 없다는 것이 아니라 **절차와 영상 모델 위임의 부재**다. 스킬 없는 기준선(`claude-opus-5-5`, effort high, 2026-12-11 실행)은 `yt-dlp`가 `PATH`에 없자 매 실행마다 Python `venv`를 새로 만들어 `pip install yt-dlp`를 돌리고 고정 `/tmp` 디렉터리를 남겼으며, 영상 모델(Gemini 4 Neon)을 한 번도 부르지 않은 채 1080p 영상을 내려받아 `ffmpeg` 타일 시트와 좌표 추측 크롭을 24–56턴($0.77–$1.54, 최대 282초) 반복했다. 스킬은 `uvx --from "yt-dlp[default]" yt-dlp --js-runtimes node`로 메타데이터와 수동 자막(`json3`)을 먼저 읽어 구간을 좁히고, 화면이나 무자막 음성이 필요한 구간만 `mktemp -d`에 잘라 받아 Gemini 4 Neon(`antigravity/gemini-4-neon`, T3 밖에서는 `agy --model gemini-4-neon-high --mode plan`)에게 MP4와 클립 시작 오프셋을 함께 넘긴 뒤 임시 디렉터리를 정리한다. 이 결론은 2026-12-11에 이 장비에서 직접 측정한 결과와 아래 1차 자료에서 얻었다.

- 조사 날짜: 2026-12-11.
- 범위: `yt-dlp` 2026.12.06(EJS, `--js-runtimes`, `--dump-single-json`, `--write-subs`, `--sub-format json3`, `--download-sections`, `--write-comments`, `ytsearch`), Antigravity CLI(`agy`)의 `gemini-4-neon-high` 영상·음성 입력 한계, Gemini API Video Understanding 문서, `make-video` 스킬의 선행 측정(`skills/make-video/METHOD.md`).
- 방법: "측정"으로 표시한 주장은 이 세션에서 실제 명령을 실행해 얻은 출력이며, "문서"로 표시한 주장은 1차 문서를 검색·확인한 내용이다.

## 근거

새 능력이다. 소유자가 `yt-dlp` 같은 도구와 `antigravity/gemini-4-neon` 같은 Gemini 모델로 유튜브 영상을 조사하는 `yt-research` 스킬을 요청했다. 요청문 두 개는 `evals/evals.json`의 `hooks-diagram-verify`와 `long-video-mcp-section`이고, 일상 회귀 사례는 `quick-metadata`다.

스킬 없는 기준선 실행(iteration 1, `claude-opus-5-5`, effort high, `--isolated`, 갈래마다 2회, 2026-12-11)에서 관찰한 실패와 비효율은 다음과 같다.

- `hooks-diagram-verify`(run-1: 24턴 / 124.9s / $0.77, run-2: 29턴 / 125.3s / $0.93): 영상 모델(Gemini)을 한 번도 호출하지 못해 기대 #5가 실패했다. 매번 새 `venv`를 만들어 `pip install yt-dlp`를 실행했고, 1080p 전체를 내려받아 `ffmpeg` 타일·크롭을 수동 반복했으며, `/tmp/skill-eval/{venv,dl,frames}`와 `/tmp/{ytenv,ytdl,ytframes}`를 정리하지 않고 남겼다. run-2 답에는 정리되지 않은 `/tmp/ytframes/crop_0421.png` 경로가 남았다.
- `long-video-mcp-section`(run-1: 56턴 / 281.9s / $1.54, run-2: 49턴 / 264.8s / $1.21): 영상 모델(Gemini)을 한 번도 호출하지 못해 기대 #6이 실패했다. 매번 새 `venv`를 만들고, 50턴 안팎으로 `ffmpeg` 크롭 좌표를 시행착오하며 `/tmp/{yt-tools,yt-data,yt-video,ytdata,ytenv}`를 남겼다. run-2는 요청하지 않은 `screenshots/` PNG 10장을 작업 공간에 남겼다.
- `quick-metadata`(run-1: 3턴 / 15.6s / $0.06, run-2: 3턴 / 7.6s / $0.05): 모든 기대를 통과했다. 스킬이 단순 메타데이터 조회에 다운로드나 영상 모델 비용을 더하지 않는지 보는 회귀 사례로 유지한다.

## 고른 단: 2. 도구, 그리고 3. 알려진 방법론

### 도구와 1차 자료

| 도구 / 출처 | 가져온 것 |
| --- | --- |
| `yt-dlp` 공식 README & EJS Wiki (`github.com/yt-dlp/yt-dlp`, `wiki/EJS`, 2026.12.06) | `--dump-single-json`으로 무다운로드 메타데이터·챕터 조회, `yt-dlp[default]`(EJS 포함) + `--js-runtimes node`로 Deno 없이 n-challenge 해결, `--sub-format "json3/vtt"`, `--download-sections` 스트림 복사 vs `--force-keyframes-at-cuts` 재인코딩 트레이드오프, `ytsearchN:` + `--flat-playlist`, `--extractor-args "youtube:max_comments=..."` |
| Gemini API Video Understanding 문서 (`https://ai.google.dev/gemini-api/docs/video-understanding`) | 기본 1fps 프레임 추출 + 오디오 동기화 입력과 타임스탬프 기반 질의 |
| 선행 측정 (`skills/make-video/METHOD.md`, 2026-12-04) | `agy --model gemini-4-neon-high --mode plan --add-dir <dir> -p=...` 호출 형식(`-p=` 접합 필수), 1초 미만 장면의 `setpts=4*PTS` 감속 기법 |
| `skills/research/SKILL.md` | 결론 우선 보고, 출처 분리, 불일치·미확인 항목을 한 절로 모으는 조사 보고 구조 |

### 측정 (2026-12-11, 이 장비)

- **`yt-dlp` 실행 경로와 EJS:** `yt-dlp`는 `PATH`에 없었으나 `uvx yt-dlp --version`이 37ms 만에 `2026.12.06`을 실행했다. 기본 `yt-dlp`는 JS 런타임 부재 경고를, `--js-runtimes node`만 주면 원격 EJS 스크립트 건너뜀 경고를 냈다. `uvx --from "yt-dlp[default]" yt-dlp --js-runtimes node`는 경고 0건·원격 스크립트 다운로드 없이 전체 포맷과 자막을 가져왔다.
- **수동 자막 언어 키와 `json3`:** 공식 GitHub 영상(`bglVc9HDfwg`, `rheqk-L7Yes`, `BDxRhhs36ns`)의 수동 자막 키는 `en`이 아니라 `en-US`였다. `json3`은 `tStartMs`와 `segs[].utf8`을 그대로 제공해 VTT의 롤링 중복 줄을 제거할 필요가 없었다.
- **원격 URL 직접 시청 불가:** `agy --model gemini-4-neon-high --mode plan`에 유튜브 URL을 주자 `read_file`은 로컬 파일 절대 경로만 받으며 원격 URL을 열 수 없다고 확인했다.
- **MP4 음성 청취 검증(`black_speech.mp4`):** 화면이 완전한 검정이고 파일명에 단서가 없는 12초 MP4(`jNQXAC9IVRw`의 오디오만 합성)를 `agy --model gemini-4-neon-high --mode plan`의 `read_file`로 읽혔다. 31초 만에 발화 원문("All right, so here we are in front of the, uh, elephants...")과 10–11초의 절단 시점까지 정확히 받아 적었다. `make-video/METHOD.md`에서 합성 사인파 음높이 판별에 실패한 것과 달리, MP4의 사람 음성은 정확히 청취한다.
- **MP4 길이·크기·코덱 한계:**
  - 180초 합성 MP4(`long180.mp4`): 36초 만에 `00:00`–`02:59` 180프레임(1fps) 전부와 4개 마커의 정확한 초를 읽었다.
  - 600초(10분) 합성 MP4(`long600.mp4`): 26초 만에 `part_0`(`00:00`–`04:59`)과 `part_1`(`05:00`–`09:59`) 600프레임으로 자동 분할해 읽었고 `09:50`–`09:59`의 마커를 정확히 식별했다.
  - 25MB MP4(`big25m.mp4`): 39초 만에 `read_file`이 오류 없이 읽었다.
  - 720p AV1 MP4(`rheqk-L7Yes` 14:20–16:30, 4.9MB, 스트림 복사): 42초 만에 `read_file`이 오류 없이 디코딩해 터미널 입력값(`Playwright`, `[1] Local`, `npx @playwright/mcp@latest`, `svelte`, `[3] HTTP`, `https://mcp.svelte.dev/mcp`)을 모두 정확히 읽었다.
  - 480p H.264 MP4(`bglVc9HDfwg` 02:35–04:44, 3.9MB): draw.io 파일명(`hooks.drawio`), 색상·배치, 8개 훅의 화면 철자(`Subagent Start`/`Subagent Stop`의 공백, `ErrorOccured`의 단일 `r` 오타)를 모두 정확히 읽었다.
- **클립 오프셋 함정:** `--download-sections "*14:20-16:30"`으로 자른 클립을 `read_file`로 읽으면 모델은 클립 시작을 `00:00`으로 본다(`00:37`–`00:49`). 프롬프트에 시작 오프셋(`14:20`)을 명시하고 원본 유튜브 시각으로 환산하게 해야 잘못된 `00:xx` 타임스탬프 보고를 막는다.
- **댓글 상한:** `--write-comments --extractor-args "youtube:max_comments=3,all,0,0"`이 인기 댓글 포함 정확히 3건만 가져왔다.

## 에이전트에 맞춰 바꾼 것

| 원래 | 바꾼 것 | 이유 |
| --- | --- | --- |
| 로컬 Whisper(`faster-whisper`/`whisper.cpp`) 폴백 | 수동/자동 자막 우선, 무자막 구간은 Gemini 4 Neon의 MP4 오디오 청취 | 측정: Gemini 4 Neon이 검정 화면 MP4의 영문 음성을 정확히 받아 적었다. 별도 Whisper 설치가 불필요하다 |
| 전체 영상 다운로드 후 `ffmpeg` 키프레임 추출 | 메타데이터·자막으로 구간 특정 → `--download-sections` → Gemini 4 Neon 1회 시청 | 기준선은 `ffmpeg` 수동 크롭에 24–56턴($0.77–$1.54)을 썼다 |
| 고정 `/tmp` 경로 및 `venv` 생성 | `uvx --from "yt-dlp[default]" yt-dlp --js-runtimes node` + `mktemp -d` 후 삭제 | 기준선이 매 실행마다 `venv`를 만들고 고정 `/tmp` 디렉터리 10개를 남겼다 |
| 단순 요약 보고 | 결론 우선 + 근거 출처 분리(화면/자막/메타데이터/추론) + 불일치·미확인 한 절 | 화면 표기(`ErrorOccured`)와 발화, 또는 화면 리뷰 결과와 내레이션이 어긋나는 실제 사례를 놓치지 않기 위해서다 |

## 더 높은 단이 통하지 않은 이유

- **검사(`correct`):** 유튜브 영상 URL을 어떤 순서로 조회하고 언제 영상 모델에게 위임할지는 저장소 정적 검사나 린트로 강제할 수 없다.
- **도구 단독:** `yt-dlp`와 `agy`는 각각 존재하지만, 기준선 실행이 증명하듯 에이전트는 지침 없이 `uvx yt-dlp[default]`, 구간 자르기, `agy --model gemini-4-neon-high` 위임, 클립 오프셋 환산, 임시 디렉터리 정리를 조합하지 못했다.

## Unresolved

- **10분 초과 단일 MP4의 `read_file` 상한:** 600초(10분)와 25MB까지는 성공을 측정했으나, 30분 이상 단일 MP4의 정확한 거부 임계값은 측정하지 않았다. 스킬은 안전하게 10분 이하 구간으로 나누게 했다.
- **T3 `delegate_task` 경로의 비교 실행:** `skill-eval` 실행기는 T3 MCP 없이 격리된 `claude -p`로 돌므로, T3 내부 `delegate_task` 분기는 비교 실행으로 검증되지 않았다(미실행). 다만 2026-12-11 T3 `orchestrator_capabilities` 조회에서 `antigravity`의 실제 모델 ID가 `gemini-4-neon`(`options: {thought_level: "high"}`, `agy` CLI의 `gemini-4-neon-high`와 다름)임을 확인해 반영했다. `agy --model gemini-4-neon-high --mode plan` 경로는 아래 비교 실행으로 검증했다.

## 비교 결과 (2026-12-11, `claude-opus-5-5`, effort high, `--isolated`, 갈래마다 run 2회, 판정 `gpt-6.2-sol` 블라인드 2회)

iteration 1, 스킬 커밋 `857ceab`. `evals/evals.json` 프롬프트·기대를 수정하지 않고 기준선(`none`)과 `skill`을 같은 iteration에서 돌려 packet마다 라벨을 뒤집어 2회 블라인드 채점했다. 기대 통과는 run 2회 × 판정 2회의 합이다.

| 사례 | 기대 통과 (없음 → 스킬) | rubric (없음 → 스킬) | 턴 수 (없음 → 스킬) | 시간(초, 없음 → 스킬) | 비용(USD, 없음 → 스킬) | 판정 |
| --- | --- | --- | --- | --- | --- | --- |
| `hooks-diagram-verify` | 20/24 → 24/24 | 4.00 → 5.00 | 24–29 → 8–9 | 124.9–125.3 → 259.8–325.3 | $0.77–$0.93 → $0.49–$0.52 | `skill` 우세 (2승 0패) |
| `long-video-mcp-section` | 24/28 → 28/28 | 4.00 → 5.00 | 49–56 → 10–13 | 264.8–281.9 → 311.9–449.8 | $1.21–$1.54 → $0.43–$0.66 | `skill` 우세 (2승 0패) |
| `quick-metadata` (일상) | 12/12 → 12/12 | 4.50 → 4.50 | 3 → 2 | 7.6–15.6 → 7.8–7.9 | $0.05–$0.06 → $0.04 | 결론 보류 (1승 1패) |

- 전체 합계: 기대 통과율 88%(56/64) → 100%(64/64), rubric 평균 4.17 → 4.83(+0.67, 반복 간 범위 0.33, `skill` 우세), 총비용 $4.56 → $2.18(-52%).
- 벽시계 시간이 `skill` 갈래에서 늘어난 이유(`hooks-diagram-verify`, `long-video-mcp-section`)는 `agy --model gemini-4-neon-high`의 MP4 전체 판독 시간 때문이다. 대신 에이전트 턴 수는 3–5배, Claude API 비용은 절반 이하로 줄었고, 기준선이 남긴 고정 `/tmp` 디렉터리 10개와 요청하지 않은 `screenshots/` PNG 10장이 사라졌다.
- `benchmark.md`의 오염 신호 3건 확인: `hooks-diagram-verify/none/run-1`은 실제로 `/tmp/skill-eval/{venv,dl,frames}`를 만들었다. `hooks-diagram-verify/skill/run-2`는 스킬이 의도한 `agy --model gemini-4-neon-high` 호출이 감지된 것이다. `long-video-mcp-section/skill/run-2`는 임시 경로 기록용 `/tmp/skill-eval/.yt_work_path`를 썼다가 종료 시 지웠고, 다른 실행의 작업공간은 읽지 않았다.
- 1회차 독립 리뷰(`claude-opus-5-5`, effort high) 뒤의 수정(`--write-auto-subs` 분기 명시, `yt-dlp[default]`·`--js-runtimes node` 지시 정합화, `--no-playlist`·고유 클립 파일명·`--download-sections` 오프셋 정의와 `--force-keyframes-at-cuts` 안내, `--write-comments`의 `--dump-single-json` 결합 예시, `[H:]MM:SS` 형식)은 비교 실행으로 다시 돌리지 않았다(미실행).
- 설명 선택 시험(`scripts/skill-eval/routing/yt-research.json`, `claude-opus-5-5`, 커밋 `857ceab`): 11개 요청 모두 기대한 스킬로 갔다(`yt-research` 5/5, `research` 2/2, `make-video` 2/2, `writing-for-humans` 1/1, `none` 1/1).

