---
name: formal-quota
description: src/quota.ts의 할당량 원장 상태 전이를 변경할 때 상한 불변식을 다시 검증한다.
---

# Formal Quota Verification

## Coverage
- Covered files and functions: `src/quota.ts` (`createLedger`, `reserve`, `refund`)
- Last verified sync commit: `a1b2c3d`

## Property
- Property: `used` never exceeds `cap` and never drops below `0`.
- Harm: A tenant can exceed its billed daily quota without being blocked.

## Bounds and assumptions
- Bounded state space: `cap = 3`, `amount` in `{1, 2, 3}`, single-threaded sequential calls.

## Run
```sh
node checks/quota_model.mjs
```
