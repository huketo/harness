# Agent guide

주문 API 서버입니다. Node 24가 TypeScript를 바로 실행합니다. `npm run check`가 저장소 검사를 모두 돌립니다.

## Rules and enforcement

| Rule | Enforced by |
| --- | --- |
| `src/`의 파일은 `console.log` 대신 `src/log.ts`의 `log()`를 씁니다. | `scripts/check.mjs` (`npm run check`) |
| 외부 HTTP 호출은 `src/api/client.ts`의 `request()`로 합니다. `src/legacy/http.ts`는 쓰지 않습니다. | `unenforced` (import 검사가 아직 없음) |
