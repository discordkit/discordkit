import * as v from "valibot";
import { boundedArray } from "@discordkit/core/validations/boundedArray";
import { boundedInteger } from "@discordkit/core/validations/boundedInteger";
import { schema } from "@discordkit/core/validations/schema";
import { ComponentType } from "./ComponentType.js";
import { overflowMenuGroupSchema } from "./OverflowMenuGroup.js";

/** The most Menu Action Items an Overflow Menu may hold, counted across all its groups. */
const MAX_MENU_ACTION_ITEMS = 8;

const _overflowMenuSchema = v.object({
  /** `25` for overflow menu component */
  type: v.literal(ComponentType.OverflowMenu),
  /** Optional identifier for component */
  id: v.exactOptional(boundedInteger()),
  /** 1 to 8 groups; max 8 Menu Action Items across all groups */
  groups: boundedArray(overflowMenuGroupSchema, { max: MAX_MENU_ACTION_ITEMS })
});

export interface OverflowMenu extends v.InferOutput<
  typeof _overflowMenuSchema
> {}

const menuActionItemCount = (menu: OverflowMenu): number =>
  menu.groups.reduce((total, group) => total + group.components.length, 0);

/**
 * ### [Overflow Menu](https://discord.com/developers/docs/components/reference#overflow-menu)
 *
 * An Overflow Menu is an interactive component that displays as a button and, when clicked, opens a menu of {@link MenuActionItem | Menu Action Items}. Menu Action Items can be organized into groups, each with an optional label. Clicking a Menu Action Item sends an interaction to your app, unless it's a link item.
 *
 * Overflow Menus are available in messages. They must be placed inside an {@link ActionRow} or a {@link Section}'s `accessory` field. In an Action Row they can be combined with other Buttons and Overflow Menus, but not with select menus.
 *
 * The Overflow Menu and each of its Menu Action Items count toward the message's 40 total component limit.
 *
 * > [!NOTE]
 * >
 * > To use this component, you need to send the message flag `1 << 15` (IS_COMPONENTS_V2) which can be activated on a per-message basis.
 */
export const overflowMenuSchema = schema<OverflowMenu>(
  // The limit spans every group, so it is checked on the menu and reported on its `groups`.
  v.pipe(
    _overflowMenuSchema,
    v.forward(
      v.check(
        (menu) => menuActionItemCount(menu) <= MAX_MENU_ACTION_ITEMS,
        (issue) => {
          const count = menuActionItemCount(issue.input);
          return `Expected at most ${MAX_MENU_ACTION_ITEMS} menu action items across the overflow menu's groups, received: ${count} items. Discord limits an overflow menu to ${MAX_MENU_ACTION_ITEMS} items in total, however they are grouped. Remove ${count - MAX_MENU_ACTION_ITEMS} of them, or move them to a second overflow menu or a button.`;
        }
      ),
      [`groups`]
    )
  )
);
