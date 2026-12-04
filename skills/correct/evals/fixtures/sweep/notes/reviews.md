# 최근 리뷰 지적

## PR 41 (세션 만료)

- `src/session.ts:11` — `Date.now()`를 직접 불렀습니다. 가짜 시계로 만료를 재현할 수 없어서 만료 경계 테스트가 실제 시간에 따라 가끔 실패합니다. `src/clock.ts`의 `Clock`을 받아서 `clock.now()`를 써 주세요.
- `src/audit.ts:4` — 로그인 로그에 사용자 이메일을 넣었습니다. 로그에는 `userId`만 남겨 주세요.

## PR 52 (쿠폰 만료)

- `src/coupons.ts:11` — 여기도 `Date.now()`입니다. PR 41과 같은 이유로 `clock.now()`로 바꿔 주세요.

## PR 57 (쿠폰 할인)

- `src/coupons.ts:15` — 변수 이름 `d`가 무엇인지 알 수 없습니다. `discount`로 바꿔 주세요.
