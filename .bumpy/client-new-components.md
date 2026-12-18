---
"@discordkit/client": minor
---

Added the message and modal components Discord introduced on 2026-12-17: Collapsible, Overflow Menu, Menu Action Item and Color Picker, and the new `size` of a Thumbnail.

**New exports**

- `ComponentType.Collapsible` (24), `ComponentType.OverflowMenu` (25), `ComponentType.MenuActionItem` (26) and `ComponentType.ColorPicker` (28).
- `Collapsible` / `collapsibleSchema` and `CollapsibleItem` / `collapsibleItemSchema`: 1 to 10 labelled items, each holding Action Rows, Sections, Text Displays, Media Galleries, Files or Separators. Accepted at the top level of a Components V2 message and inside a Container, never inside another Collapsible.
- `OverflowMenu` / `overflowMenuSchema` and `OverflowMenuGroup` / `overflowMenuGroupSchema`: 1 to 8 groups holding at most 8 Menu Action Items between them. Accepted in an Action Row and as a Section's `accessory`.
- `MenuActionItem` / `menuActionItemSchema`, with `InteractiveMenuActionItem` and `LinkMenuActionItem`, and `MenuActionItemStyle` / `menuActionItemStyleSchema`. An item with the Default or Danger style must have a `customId` and no `url`; a Link item must have a `url` (at most 512 characters) and no `customId`. The type is a union on `style`, so TypeScript catches a link item without a URL.
- `ColorPicker` / `colorPickerSchema`, accepted inside a Label, with a `default` color from `0x000000` to `0xFFFFFF`; and `ColorPickerResponse` / `colorPickerResponseSchema` for what a modal submission returns (`value` is the RGB integer, or `null` when the picker was optional and left unset).
- `ThumbnailSize` / `thumbnailSizeSchema`.

**Changed types.** These widen existing exports, so code that switches over them exhaustively, or assigns them to the old narrower types, stops compiling until it handles the new members:

- `ActionRow["components"]` is now `(Button | OverflowMenu)[] | Select[] | TextInput[]` (was `Button[] | Select[] | TextInput[]`). A row holds up to 5 Buttons and Overflow Menus combined, never beside a select. Code that treats every child of a non-select row as a `Button` must narrow on `type` first.
- `Section["accessory"]` is now `Thumbnail | Button | OverflowMenu` (was `Thumbnail | Button`).
- `Container["components"]` and the top level of `MessageComponent` (a Components V2 message) now include `Collapsible`.
- `Thumbnail` gains an optional `size: ThumbnailSize`.
- `Label["component"]` now includes `ColorPicker`, and `LabelResponseComponent` (the component of a `LabelResponse` in a modal submission) now includes `ColorPickerResponse`.
- `Component`, and so `componentSchema`, now include `Collapsible`, `OverflowMenu`, `MenuActionItem` and `ColorPicker`.
- `ComponentType` has four new members; an exhaustive `switch` over it needs cases for them.

**Limits.** The 40 component limit of a Components V2 message now counts a Collapsible and the components inside its items (the items themselves do not count), and an Overflow Menu and each of its Menu Action Items. Text Displays inside a Collapsible count toward the 4000 character limit. A message made only of action rows is counted the same way once a row holds an Overflow Menu, because Overflow Menus need the `IS_COMPONENTS_V2` flag.
