import * as v from "valibot";
import { boundedArray } from "@discordkit/core/validations/boundedArray";
import { boundedString } from "@discordkit/core/validations/boundedString";
import { schema } from "@discordkit/core/validations/schema";
import { actionRowSchema } from "./ActionRow.js";
import { sectionSchema } from "./Section.js";
import { textDisplaySchema } from "./TextDisplay.js";
import { mediaGallerySchema } from "./MediaGallery.js";
import { fileSchema } from "./File.js";
import { separatorSchema } from "./Separator.js";

const _collapsibleItemSchema = v.object({
  /** Text displayed for the item; 1-100 characters. Plain text: markdown is not rendered. */
  label: boundedString({ max: 100 }),
  /** Text displayed below the label; 1-100 characters. Plain text: markdown is not rendered. */
  description: v.exactOptional(boundedString({ max: 100 })),
  /** Whether the item is expanded when the message is first displayed (defaults to `false`) */
  expanded: v.exactOptional(v.boolean()),
  /** Components shown when the item is expanded; at least 1 */
  components: boundedArray(
    v.union([
      actionRowSchema,
      sectionSchema,
      textDisplaySchema,
      mediaGallerySchema,
      fileSchema,
      separatorSchema
    ])
  )
});

export interface CollapsibleItem extends v.InferOutput<
  typeof _collapsibleItemSchema
> {}

/**
 * ### [Collapsible Item](https://discord.com/developers/docs/components/reference#collapsible-collapsible-item-structure)
 *
 * One item of a {@link Collapsible}: a label and optional description that users click to show or hide its components. An item is not a component itself and does not count toward the message's 40 total component limit, but the components inside it do.
 */
export const collapsibleItemSchema = schema<CollapsibleItem>(
  _collapsibleItemSchema
);
