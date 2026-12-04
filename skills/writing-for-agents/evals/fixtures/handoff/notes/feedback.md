# 마이그레이션 뒤 장애 두 건

- 10월: `stock_items.qty`를 `on_hand`로 바꾼 마이그레이션. 에이전트는 `src/stock/repository.ts`만 고치고 3단계를 끝냈다. `src/reports/daily.ts`의 SQL 문자열이 `qty`를 그대로 써서 배포 다음 날 일일 보고서가 실패했다.
- 11월: `reserved` 열을 추가하면서 `hold`를 없앤 마이그레이션. 에이전트는 TypeScript 타입 오류가 난 파일만 고쳤다. `src/jobs/cleanup.ts`의 SQL 문자열과 `scripts/backfill.sql`이 `hold`를 그대로 써서 야간 작업이 실패했다.

두 번 모두 타입 검사와 `npm test`는 통과했다. SQL 문자열 안의 열 이름은 타입 검사가 보지 못한다.
