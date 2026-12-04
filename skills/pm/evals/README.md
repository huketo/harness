# pm 평가 도구

이 디렉터리는 평가 실행기가 에이전트에게 복사하지 않는다(`scripts/skill-eval/lib/run/files.ts`의 `skillExclude`). 그래서 판정 세부 규칙과 사례 목록은 여기에만 둔다. 목표와 결과의 기록은 [`../METHOD.md`](../METHOD.md)가 소유한다.

## G1 판정 규칙

- 고정 목록 [`g1-manifest.json`](g1-manifest.json)의 17개 사례(결과 파일 경로를 지정하지 않고 완성 산출물을 요구하는 사례)마다, 판정할 갈래의 `runtime/hstack/pm/`에 사례별 주 산출물 이름 규칙에 맞는 `.md`가 있어야 한다.
- `research-notes*.md`를 뺀 모든 `.md`(주 산출물과 후속 산출물)의 본문이 `final.md`에 그대로 들어 있어야 한다. 정규화는 CRLF→LF, 줄 끝 공백, 앞뒤 빈 줄만 다룬다. 줄 안의 공백, 줄 구조, 들여쓰기는 그대로 비교하므로 표를 한 줄로 뭉개면 실패다. 빈 본문도 실패다. `.py` 같은 `.md` 아닌 파일은 대상이 아니다.
- `meta.json`이 객체가 아니거나 `rc`가 0이 아니거나 `timedOut`이 참이면 실패다.
- `skill` 갈래는 게이트이고, `previous` 갈래에도 같은 검사기를 돌려 기준선으로 보고한다.

## 도구

- [`isolated-eval.mjs`](isolated-eval.mjs): 바꾸지 않은 `run.ts`를 (사례, 갈래)마다 한 번씩 부른다. `run.ts`와 같은 `--suite`, `--iteration`(필수), `--ref`, `--model`, `--effort`, `--case`, `--arm`, `--out-root`를 받는다.
  - 사례 순서대로, 사례마다 `previous` 다음 `skill`로 순차 실행하고 `--runs 1`, `--parallel 1`을 넘긴다.
  - 호출마다 사례·갈래 이름이 드러나지 않는 비공개 `XDG_RUNTIME_DIR`(`mkdtemp`, 권한 `0700`)을 주고, 나머지 환경 변수는 물려준다. 호출이 끝나면 `hstack/pm/` 아래 일반 파일만 임시 디렉터리로 복사한 뒤 원자적 rename으로 `<run>/runtime/`을 만든다(저장 파일이 없어도 빈 `runtime/`). 임시 디렉터리는 `finally`에서 지운다.
  - 어떤 실행을 건너뛰거나 지우기 전에 선택 전체를 `run.ts --dry-run`으로 검증한다(스위트 스냅숏, 모델, effort, 로컬 ref). 어긋나면 아무것도 지우지 않고 멈춘다.
  - 게이트 평가는 새 iteration 번호로 시작하고, 이어 하기는 이 래퍼로 만든 실행 1회짜리 iteration에만 쓴다. 실행기는 iteration에 기록된 가장 큰 실행 횟수를 유지하므로, 여러 번 실행한 iteration을 이어 하면 그 기록과 추가 실행이 벤치마크에 남는다.
  - 이어 하기: `meta.json`이 `rc` 0이고 시간 초과가 아니며 `runtime/`이 있을 때만 건너뛴다. 아니면 그 `<case>/<arm>/run-1`만 지우고 `--force` 없이 다시 실행한다. 쌍마다 재시도는 한 번이며, 다시 실패하면 멈춘다.
  - SIGINT·SIGTERM을 받으면 실행 중인 `run.ts`에 전달하고, 재시도나 다음 실행 없이 130 또는 143으로 끝난다.
- [`g1-check.mjs`](g1-check.mjs): `--iteration-dir`, `--arm`(기본 `skill`)을 받아 사례별 결과와 합계를 출력하고, 하나라도 실패하면 0이 아닌 코드로 끝난다. 조사 메모 이름 규칙을 내보내 [`contract.test.mjs`](contract.test.mjs)와 같은 값을 쓴다.
- [`contract.test.mjs`](contract.test.mjs): `SKILL.md` 공통 계약 절의 단일 존재, 플레이북 1단계 앞 안내 문장, 금지 표현 부재, 답 필수 항목 줄의 고정 접두사, 조사 메모 규칙 일치를 확인한다.
- 단위 테스트(`*.test.mjs`)는 `mise run test`가 실행한다. `isolated-eval.test.mjs`는 가짜 `claude`를 임시 `PATH` 앞에 두고 실제 `run.ts`를 오프라인으로 돌린다.

## 실행 예

```bash
node scripts/skill-eval/from-evals.ts --skill skills/pm --previous <기준 커밋>
node skills/pm/evals/isolated-eval.mjs --suite var/skill-eval/suites/pm/suite.json --iteration <n> \
  --arm previous,skill --ref previous=<기준 커밋> --model <모델> --effort high
node scripts/skill-eval/grade.ts --iteration-dir var/skill-eval/pm-cases/iteration-<n>
node skills/pm/evals/g1-check.mjs --iteration-dir var/skill-eval/pm-cases/iteration-<n> --arm skill
```
