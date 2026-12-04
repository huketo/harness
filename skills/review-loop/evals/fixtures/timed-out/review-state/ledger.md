# 원장: spend-tiers

의도: 누적 구매액 구간별 할인율을 계산한다. 원 단위 아래는 버린다.

| id | 회차 | 심각도(재판정) | 결과 | 근거 |
| --- | --- | --- | --- | --- |
| S1 | 1 | should | fixed | src/discounts.ts:7 `[...tiers]`로 복사한 뒤 정렬 |
| S2 | 1 | should | fixed | src/discounts.ts:8 `Math.round`를 `Math.floor`로 바꿈 |
