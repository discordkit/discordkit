---
"@discordkit/native": patch
---

Verified against Discord Social SDK `1.11.25595`, the December 2026 hotfix build of 1.11. Its C ABI is the same as `1.11.24259`, so nothing in the package's API changed and the minimum supported build is still `1.10.19337`. The docs of `editUserMessage` and `deleteUserMessage` now say what the SDK's own reference added in this build: only a message's author can edit or delete it, and for a message that does not exist the promise rejects with the SDK's HTTP error.
