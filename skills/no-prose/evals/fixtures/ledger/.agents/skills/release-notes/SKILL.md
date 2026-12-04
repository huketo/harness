---
name: release-notes
description: Use when preparing release notes for a new ledger version.
---

# Release notes

1. List the changes since the last version tag with `git log --oneline <last-tag>..HEAD`.
2. Group them into Added, Changed, Fixed, and Removed. Leave out changes that only touch tests or tooling.
3. Write each entry for the person who runs ledger, not for its developers: say what changes for them, not which file changed.
4. Call out any change to stored amounts, rounding, or fees at the top under "Check before upgrading", with the old and new behavior.
5. Add the entry to the top of `CHANGELOG.md` under the new version and today's date, and bump `version` in `package.json` to match.
