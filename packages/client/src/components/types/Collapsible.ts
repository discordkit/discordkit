import * as v from "valibot";
import { boundedArray } from "@discordkit/core/validations/boundedArray";
import { boundedInteger } from "@discordkit/core/validations/boundedInteger";
import { schema } from "@discordkit/core/validations/schema";
import { ComponentType } from "./ComponentType.js";
import { collapsibleItemSchema } from "./CollapsibleItem.js";

const _collapsibleSchema = v.object({
  /** `24` for collapsible component */
  type: v.literal(ComponentType.Collapsible),
  /** Optional identifier for component */
  id: v.exactOptional(boundedInteger()),
  /** 1 to 10 collapsible items */
  items: boundedArray(collapsibleItemSchema, { max: 10 })
});

export interface Collapsible extends v.InferOutput<typeof _collapsibleSchema> {}

/**
 * ### [Collapsible](https://discord.com/developers/docs/components/reference#collapsible)
 *
 * A Collapsible is a top-level layout component that groups components into one or more items. Each item has a label and an optional description, and users can click an item to show or hide its components.
 *
 * Collapsibles are available in messages and can be placed at the top level or inside a {@link Container}. They can't be placed inside another Collapsible.
 *
 * Expanding or collapsing an item happens only on the user's client and doesn't send an interaction to your app. Each user can expand and collapse items independently, and multiple items can be expanded at the same time.
 *
 * The Collapsible and the components within its items count toward the message's 40 total component limit. The Collapsible Items themselves don't.
 *
 * > [!NOTE]
 * >
 * > To use this component, you need to send the message flag `1 << 15` (IS_COMPONENTS_V2) which can be activated on a per-message basis.
 */
export const collapsibleSchema = schema<Collapsible>(_collapsibleSchema);
