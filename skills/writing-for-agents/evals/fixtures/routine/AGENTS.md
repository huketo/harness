# Agent guide

가계부 웹 앱입니다. React와 Vite를 씁니다.

## 명령

- `pnpm dev`: 개발 서버
- `pnpm build`: 빌드
- `pnpm test`: 테스트

## 작업 순서

1. 바꿀 컴포넌트를 쓰는 화면을 먼저 확인합니다.
2. 변경을 덮는 테스트를 `npm test`로 돌립니다.
3. 금액은 `src/money.ts`의 `formatWon()`으로만 표시합니다.
