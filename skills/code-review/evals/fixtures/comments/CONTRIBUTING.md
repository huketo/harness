# Contributing

- TypeScript는 Node 24의 type stripping으로 바로 실행합니다. `enum`과 `namespace`는 쓰지 않습니다.
- 금액은 `src/money.ts`의 `Money`(원 단위 정수)로 다룹니다. 계산 결과는 `won()`으로 다시 감쌉니다.
- 도메인 오류는 `src/errors.ts`의 `DomainError`를 상속합니다.
- `export default`를 쓰지 않습니다.
- 외부 호출이 실패하면 오류를 던지고, 호출자가 그 오류를 처리합니다.
