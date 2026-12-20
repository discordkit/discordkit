import * as v from "valibot";
import { boundedArray } from "@discordkit/core/validations/boundedArray";
import { boundedString } from "@discordkit/core/validations/boundedString";
import { schema } from "@discordkit/core/validations/schema";
import { menuActionItemSchema } from "./MenuActionItem.js";

const _overflowMenuGroupSchema = v.object({
  /** Header text displayed above the group; 1-80 characters */
  label: v.exactOptional(boundedString({ max: 80 })),
  /** 1 to 8 Menu Action Items */
  components: boundedArray(menuActionItemSchema, { max: 8 })
});

export interface OverflowMenuGroup extends v.InferOutput<
  typeof _overflowMenuGroupSchema
> {}

/**
 * ### [Overflow Menu Group](https://discord.com/developers/docs/components/reference#overflow-menu-overflow-menu-group-structure)
 *
 * A group of Menu Action Items in an {@link OverflowMenu}, with an optional label shown above it.
 */
export const overflowMenuGroupSchema = schema<OverflowMenuGroup>(
  _overflowMenuGroupSchema
);
