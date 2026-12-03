---
"@discordkit/client": patch
---

Fixed `interactionSchema`, which could not parse a message component interaction or a modal submission.

- **Interactions parse by type.** `interactionSchema` now checks `data` against the structure Discord sends for the interaction's `type`: application command data for commands and autocomplete, message component data for button clicks and select menus, and modal submit data for modal submissions. Only application command data was accepted, so every component interaction and modal submission failed to parse. New exports `PingInteraction`, `ApplicationCommandInteraction`, `MessageComponentInteraction` and `ModalSubmitInteraction`. **Type change**: `Interaction` is now the union of those four instead of a single interface, so `data` is typed by `type` once you narrow on it. Code that reads command fields such as `data.name` or `data.options` without first checking `interaction.type` no longer compiles; check `type` first. An interface that `extends Interaction` no longer compiles; extend the variant it handles instead. The same applies to handlers passed to `onInteractionCreate` in `@discordkit/gateway`, which receive this type.
