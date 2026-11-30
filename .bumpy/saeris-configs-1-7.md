---
"@discordkit/client": patch
"@discordkit/core": patch
"@discordkit/electron": patch
"@discordkit/gateway": patch
"@discordkit/native": patch
"@discordkit/oauth": patch
"@discordkit/tauri": patch
---

Internal cleanup from the `@saeris/configs` 1.7 lint rules (declaration order, named regex groups, non-mutating array methods, numeric separators). No public API or behaviour changes, with one small exception: `toBlob` and `hasSize` in `@discordkit/core` now throw a `TypeError` (still an `Error`, with the same message) for a malformed data URI.
