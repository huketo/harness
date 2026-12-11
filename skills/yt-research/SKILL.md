---
name: yt-research
description: 유튜브 영상·재생목록·검색 결과를 조사해 내용, 화면, 자막, 타임스탬프 근거를 정리할 때 사용한다. 영상 내용 확인·요약, 화면 속 코드·슬라이드·다이어그램 판독, 긴 영상의 특정 구간 발췌 조사에 쓴다. 웹 문서·코드 1차 자료 조사는 research, 영상 제작은 make-video를 쓴다.
---

# YouTube Research

`yt-dlp`로 메타데이터·자막·필요한 구간만 추출하고, 화면이나 무자막 음성을 확인해야 할 때만 Gemini 4 Neon(`antigravity/gemini-4-neon`)에게 MP4를 보여 근거를 모은다. 임시 파일은 `mktemp -d` 안에서만 다루고 끝나기 전에 지운다.

제목·채널·길이·업로드 날짜·챕터 목록·검색 목록처럼 메타데이터만으로 답할 수 있는 요청이면 아래 2–3절을 건너뛴다. 단일 영상은 `--no-playlist --dump-single-json`(검색·재생목록은 `--flat-playlist --dump-single-json`)만 실행해 몇 줄로 바로 답하고, 영상을 내려받거나 영상 모델을 부르거나 작업 공간에 파일을 만들지 않는다.

## 1. 메타데이터와 자막을 먼저 읽는다

- `uvx --from "yt-dlp[default]" yt-dlp`를 기본으로 쓴다(`yt-dlp[default]`에는 EJS 풀이가 포함된다). `PATH`에 EJS를 포함한 `yt-dlp`가 이미 있으면 그대로 써도 된다. Python `venv`를 새로 만들어 `pip install`하지 않는다.
- Node.js 환경에서는 `--js-runtimes node`를 붙인다(`deno`가 있으면 생략해도 된다). 아래 예시는 `node` 기준이다.
- 내려받는 모든 파일은 `WORK=$(mktemp -d)` 아래에만 두고, 끝날 때 `rm -rf -- "$WORK"`로 지운다. 작업 공간이나 고정된 `/tmp` 이름(`/tmp/ytdl` 등)에 내려받지 않는다.

```bash
YT=(uvx --from "yt-dlp[default]" yt-dlp --js-runtimes node)

"${YT[@]}" --no-playlist --dump-single-json --no-warnings "<URL>" > "$WORK/meta.json"
```

1. `meta.json`에서 `id`, `title`, `channel`(또는 `uploader`), `upload_date`, `duration`, `chapters`, `description`, `subtitles` 키, `automatic_captions` 키를 확인한다.
   - URL 없이 주제로 찾거나 재생목록을 조사할 때는 `"${YT[@]}" --flat-playlist --dump-single-json --no-warnings "<재생목록 URL 또는 ytsearch5:검색어>"`로 `.entries[]` 후보를 좁힌 뒤, 고른 개별 영상 URL마다 `--no-playlist`로 아래 절차를 반복한다.
   - 댓글 여론이 필요할 때만 메타데이터 조회 명령에 `--write-comments --extractor-args "youtube:max_comments=30,all,0,0"`을 붙인다(`--dump-single-json`이나 `--skip-download` 없이 실행하면 영상 전체를 내려받는다):
     `"${YT[@]}" --no-playlist --dump-single-json --no-warnings --write-comments --extractor-args "youtube:max_comments=30,all,0,0" "<URL>" > "$WORK/meta.json"`
2. 발화 내용이나 목표 구간을 찾아야 하면, 대상 언어(원본 발화 또는 요청 언어; 수동 자막은 `en` 대신 `en-US` 같은 지역 태그를 쓰는 경우가 많다)를 `subtitles`에서 먼저 찾고, 해당 언어 수동 자막이 없을 때만 `automatic_captions`를 `--write-auto-subs`로 받는다. 중복 줄이 없는 `json3`을 우선한다(`--sub-format "json3/vtt"`).

```bash
# 대상 언어의 수동 자막이 subtitles에 있을 때
"${YT[@]}" --no-playlist --skip-download --write-subs --sub-langs "<확인한 언어키>" --sub-format "json3/vtt" -o "$WORK/<id>" "<URL>"
# 대상 언어의 수동 자막이 없고 automatic_captions에만 있을 때
"${YT[@]}" --no-playlist --skip-download --write-auto-subs --sub-langs "<확인한 언어키>" --sub-format "json3/vtt" -o "$WORK/<id>" "<URL>"
```

3. 챕터와 타임스탬프 자막으로 조사 대상 구간을 좁힌다.

완료 기준: 메타데이터가 확보되었고, 자막만으로 충분한 질문이면 답변 근거가 모였으며, 화면·음성 확인이 필요하면 내려받을 정확한 구간(`시작–끝`)이 정해졌다.

## 2. 화면·무자막 음성은 Gemini 4 Neon으로 본다

화면 속 코드·명령어·URL·슬라이드·다이어그램·UI를 읽어야 하거나, 화면과 발화의 일치 여부를 대조하거나, 자막이 없어 음성을 직접 들어야 할 때만 MP4를 내려받아 Gemini 4 Neon에게 보인다. Gemini가 가능할 때 `ffmpeg`로 프레임을 대량 추출해 수동 크롭을 반복하지 않는다.

1. **구간과 해상도만 받아 크기와 시간을 줄인다.**
   - 긴 영상이나 특정 구간 질문은 `--download-sections "*[H:]MM:SS-[H:]MM:SS"`(앞뒤 몇 초 여유)로 필요한 구간만 받는다. 영상·구간마다 출력 파일명을 다르게(`$WORK/<id>-<start>-<end>.mp4`) 지정해 기존 파일 건너뛰기를 막는다.
   - 기본 스트림 복사는 키프레임에 맞춰 시작이 몇 초 앞당겨질 수 있다. 초 단위로 정확한 시각이 필요하면 `--force-keyframes-at-cuts`를 붙이거나 환산한 시각을 자막 타임스탬프와 대조한다.
   - `read_file`은 MP4를 1fps(5분=300프레임 단위 분할)로 읽으므로 10분을 넘는 구간은 10분 이하 조각으로 나눈다. 일반 화면·슬라이드·화이트보드는 `height<=480`, 작은 터미널 명령어나 코드 문구를 읽어야 하면 `height<=720`으로 받는다.

```bash
"${YT[@]}" --no-playlist -f "bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[height<=720][ext=mp4]/b[height<=720]" \
  --merge-output-format mp4 --download-sections "*14:20-16:30" -o "$WORK/<id>-1420-1630.mp4" "<URL>"
```

2. **현재 실행 환경에 맞는 경로로 Gemini 4 Neon에게 MP4를 보인다.** (`read_file`은 원격 유튜브 URL을 열지 못하므로 반드시 로컬 MP4 절대 경로를 준다.)
   - **현재 에이전트가 이미 Gemini 4 Neon(영상 `read_file` 가능)일 때:** 해당 MP4를 `read_file`로 직접 읽는다.
   - **T3 Code 스레드에서 다른 모델이 실행 중이고 `orchestrator_capabilities`에 `antigravity` / `gemini-4-neon`이 있으며 부모가 Full access일 때:** 카탈로그에서 확인한 `target`(예: `{providerInstanceId: "antigravity", model: "gemini-4-neon", options: {thought_level: "high"}}`)과 `runtimeMode: "full-access"`로 `delegate_task`에 절대 경로와 질문을 넘긴다.
   - **T3 밖이거나 `delegate_task`로 Antigravity를 띄울 수 없을 때:** Antigravity CLI를 `--mode plan`으로 실행한다. `-p=` 뒤에 프롬프트를 붙인다.

```bash
agy --model gemini-4-neon-high --mode plan --add-dir "$WORK" --print-timeout 600s -p="$(cat "$WORK/prompt.md")"
```

3. **`prompt.md`에는 아래를 반드시 적는다.**
   - 로컬 MP4 절대 경로와 **클립 시작 오프셋**(`--download-sections`에 실제로 넘긴 여유 포함 시작값; 전체 영상이면 `00:00`). 모든 타임스탬프를 클립 기준 `00:xx`가 아니라 **원본 유튜브 영상 시각(`시작 오프셋 + 클립 시각`)**으로 환산해 적으라고 지시한다.
   - 확인해야 할 구체적 질문: 화면에 적힌 정확한 문자열(오타·대소문자·띄어쓰기 그대로), 색상·배치·구조, 음성/자막과 화면의 불일치, 잘리거나 읽기 어려운 부분.
4. **한계와 폴백:** `read_file`은 MP4의 1fps 프레임과 사람 음성을 함께 읽는다. 1초보다 짧은 화면 전환을 놓쳤으면 해당 몇 초만 `ffmpeg -vf "setpts=4*PTS"`로 늦춘 사본을 보이고 시각을 4로 나눈다. Gemini 호출이 불가능하거나 실패하면 대상 구간의 핵심 프레임을 `ffmpeg`로 뽑아 직접 확인하고, 영상 모델이 보지 않았다고 보고한다.

완료 기준: 요청한 시각·음성 근거가 원본 유튜브 타임스탬프로 확보되었고, `$WORK` 디렉터리가 삭제되었다.

## 3. 근거를 구분해 보고하고 필요할 때만 저장한다

- 답의 첫머리에 질문의 결론·핵심 발견을 바로 두고, 영상 메타데이터(제목, 채널, 업로드 날짜, 길이, URL)를 붙인다.
- 모든 핵심 주장에 **원본 유튜브 타임스탬프(`[H:]MM:SS`)**와 **근거 출처**를 구분해 적는다: 화면 관찰(검사한 모델 이름, 예: `Gemini 4 Neon / gemini-4-neon-high`), 자막/음성(수동 자막·자동 자막·Gemini 음성 청취 구분), 메타데이터/설명, 추론.
- **불일치와 미확인 항목**은 한 절(`확인 필요`)로 모은다: 발화/자막과 화면이 다른 부분, 편집 컷으로 잘리거나 읽기 어려운 부분, 영상 속 표기·명령어가 공식 문서 최신값과 같은지 확인하지 않은 점.
- 사용자가 파일·조사 노트 저장을 요청했을 때만 작업 공간에 Markdown 파일을 만들고 최종 답에 경로를 적는다. 요청하지 않은 스크린샷 폴더나 내려받은 미디어·자막 파일(`.mp4`, `.webm`, `.m4a`, `.vtt`, `.json3`, `.srt`)은 작업 공간에 남기지 않는다.
