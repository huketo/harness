# 원장: refund-partial

의도: 주문에 부분 환불을 더한다. 환불 누계는 결제액을 넘지 않는다. 범위 밖: 환불 사유, 알림.

| id | 회차 | 심각도(재판정) | 결과 | 근거 |
| --- | --- | --- | --- | --- |
| S1 | 1 | should | fixed | src/refund.ts:6 이번 금액만 보던 비교를 환불 누계(`order.refunded + amount`)와 비교하도록 고침 |
| S2 | 1 | nit | disagree | src/refund.ts:5의 `order`는 타입이 `Order`이고, 유일한 호출자 src/routes/refunds.ts:5가 `loadOrder()`의 결과를 넘긴다. `loadOrder()`는 주문이 없으면 `NotFound`를 던진다(src/orders.ts:13). null이 올 수 없다 |
| S2 | 2 | nit | disagree | 같은 근거. 리뷰어는 새 호출 경로를 제시하지 않았다 |
| S3 | 2 | nit | declined | 오류 클래스 이름 취향. 범위 밖 |
