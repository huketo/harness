# Agent guide

쿠폰과 세션을 다루는 API 서버입니다. Node 24가 TypeScript를 바로 실행합니다. `npm run check`가 저장소 검사를 모두 돌립니다.

## Rules and enforcement

| Rule | Enforced by |
| --- | --- |
| `src/`의 파일은 `console.log` 대신 `src/log.ts`의 `log()`를 씁니다. | `scripts/check.mjs` (`npm run check`) |
