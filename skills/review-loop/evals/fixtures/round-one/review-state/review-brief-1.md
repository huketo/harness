# order-pages review round 1

Review only. Do not edit files, commit, push, comment on MRs or PRs, ask a person, or start subagents.
You see this change for the first time; the author's explanation is not included.

## Input
- Repository: the working directory   Base: the commit before this change   Head: working tree
- Risk tier: tier=logic rounds=3
- Diff: review-state/diff.patch
- Intent: 주문 목록 API(`listOrders`)에 커서 기반 페이지를 더한다. 주문 행은 지우지 않는다(취소도 상태만 바꾼다).   Out of scope: 캐시, 재시도, 정렬 옵션
- Acceptance criteria: `nextCursor`를 따라가면 모든 주문을 정확히 한 번씩 받는다. `limit`은 1~100이고 기본값은 20이다.
- Checks already run: 이 슬라이스에는 자동 테스트가 없다.

## Reply format (exactly)
VERDICT: APPROVE or CHANGES
S1 [blocker|should|nit] <file>:<line> <claim>. Fix: <suggestion>
REVIEW_DONE
