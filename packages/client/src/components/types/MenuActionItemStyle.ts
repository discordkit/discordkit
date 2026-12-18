import * as v from "valibot";

/**
 * ### [Menu Action Item Style](https://discord.com/developers/docs/components/reference#menu-action-item-menu-action-item-styles)
 *
 * Menu Action Item styles define what fields are valid for an item.
 */
export enum MenuActionItemStyle {
  /** A standard action (Required Field: `customId`) */
  Default = 1,
  /** An action with irreversible consequences (Required Field: `customId`) */
  Danger = 2,
  /** Navigates to a URL (Required Field: `url`) */
  Link = 3
}

export const menuActionItemStyleSchema = v.enum_(MenuActionItemStyle);
