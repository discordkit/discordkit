---
"@discordkit/client": patch
---

Fixed webhook, interaction response and text input schemas that rejected payloads Discord accepts, accepted payloads Discord rejects, or gave a result the wrong type.

- **Deferred interaction responses.** The `flags` of a `DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE` response now only accept `EPHEMERAL`, the one flag Discord allows there. Any number was accepted before, so a deferral with a flag such as `IS_COMPONENTS_V2` passed validation and only failed at the API. New exports `DeferredCallbackMessageFlags` and `deferredCallbackMessageFlag`. The type of `flags` is unchanged (`number`).
- **Empty embeds on webhook and interaction endpoints.** `executeWebhook`, `editWebhookMessage`, `createFollowupMessage`, `editFollowupMessage` and `editOriginalInteractionResponse` accept `embeds: []`, as `createMessage` and `editMessage` already did. On the three edit endpoints an empty array is how a message's embeds are removed, and the edit could not be sent. No type changes.
- **Empty text input values.** A text input's pre-filled `value` may be an empty string. Discord gives it only a maximum length, so a modal re-opened with a field the user had left blank failed validation. No type changes.
- **`executeWebhook` result.** `executeWebhook` resolves to the created `Message` when called with `wait: true`, as Discord returns it, and to `undefined` otherwise. **Type change**: it now returns `Promise<Message | undefined>` instead of `Promise<void>`. Code that annotated the result as `void`, or passed `executeWebhook` where a function returning `Promise<void>` is required, no longer compiles.
