import * as v from "valibot";
import { boundedInteger } from "@discordkit/core/validations/boundedInteger";
import { boundedString } from "@discordkit/core/validations/boundedString";
import {
  partialSchema,
  pickFields,
  schema,
  variantSchema
} from "@discordkit/core/validations/schema";
import { url } from "@discordkit/core/validations/url";
import { emojiSchema } from "../../emoji/types/Emoji.js";
import { ComponentType } from "./ComponentType.js";
import { MenuActionItemStyle } from "./MenuActionItemStyle.js";

// The style decides which of `customId` and `url` an item takes, so each style is its own object and the item is a variant on `style`. The field an item must not have is typed `undefined`, so a payload that sets it fails here instead of having the field silently dropped.

const menuActionItemEntries = {
  /** `26` for menu action item component */
  type: v.literal(ComponentType.MenuActionItem),
  /** Optional identifier for component */
  id: v.exactOptional(boundedInteger()),
  /** Text that appears on the item; 1-80 characters */
  label: boundedString({ max: 80 }),
  /** Text that appears below the label; 1-100 characters */
  description: v.exactOptional(boundedString({ max: 100 })),
  /** A partial emoji: `name`, `id`, and `animated`, each optional. A Unicode emoji needs only its `name`. */
  emoji: v.exactOptional(
    partialSchema(pickFields(emojiSchema, [`id`, `name`, `animated`]))
  ),
  /** Whether the item is disabled (defaults to `false`) */
  disabled: v.exactOptional(v.boolean())
};

const _interactiveMenuActionItemSchema = v.object({
  ...menuActionItemEntries,
  /** A menu action item style other than Link (defaults to `1`, Default) */
  style: v.exactOptional(
    v.picklist([MenuActionItemStyle.Default, MenuActionItemStyle.Danger])
  ),
  /** Developer-defined identifier for the item; 1-100 characters */
  customId: boundedString({ max: 100 }),
  /** Not allowed: only link items have a URL */
  url: v.exactOptional(
    v.undefined(
      (issue) =>
        `Expected no \`url\` on a menu action item with the Default or Danger style, received: ${issue.received}. Only link items navigate to a URL; the other styles send your app an interaction identified by \`customId\`. Remove \`url\`, or set \`style\` to ${MenuActionItemStyle.Link} (Link) and remove \`customId\` to open the URL instead.`
    )
  )
});

export interface InteractiveMenuActionItem extends v.InferOutput<
  typeof _interactiveMenuActionItemSchema
> {}

const _linkMenuActionItemSchema = v.object({
  ...menuActionItemEntries,
  /** `3` for a link item */
  style: v.literal(MenuActionItemStyle.Link),
  /** URL for link-style items; max 512 characters */
  url: v.pipe(
    url,
    v.maxLength(
      512,
      (issue) =>
        `Expected a menu action item URL of at most 512 characters, received: ${issue.received} characters. Discord limits a link item's URL to 512 characters. Use a shorter URL, for example one without tracking parameters.`
    )
  ) as v.GenericSchema<string>,
  /** Not allowed: a link item sends no interaction, so it has no custom ID */
  customId: v.exactOptional(
    v.undefined(
      (issue) =>
        `Expected no \`customId\` on a link menu action item, received: ${issue.received}. A link item opens its URL and never sends your app an interaction, so there is nothing for a custom ID to identify. Remove \`customId\`, or use the Default or Danger style and remove \`url\` to receive an interaction instead.`
    )
  )
});

export interface LinkMenuActionItem extends v.InferOutput<
  typeof _linkMenuActionItemSchema
> {}

export type MenuActionItem = InteractiveMenuActionItem | LinkMenuActionItem;

/**
 * ### [Menu Action Item](https://discord.com/developers/docs/components/reference#menu-action-item)
 *
 * A Menu Action Item is an interactive component that represents a single action in an {@link OverflowMenu}. Like a {@link Button}, it sends an interaction to your app when clicked, unless it's a link item.
 *
 * Menu Action Items must be placed inside an Overflow Menu group.
 *
 * Non-link items **must** have a `customId`, and cannot have a `url`. Link items **must** have a `url`, and cannot have a `customId`. Link items do not send an interaction to your app when clicked.
 */
export const menuActionItemSchema = variantSchema<MenuActionItem>(`style`, [
  schema<InteractiveMenuActionItem>(_interactiveMenuActionItemSchema),
  schema<LinkMenuActionItem>(_linkMenuActionItemSchema)
]);
