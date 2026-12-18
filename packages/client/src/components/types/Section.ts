import * as v from "valibot";
import { boundedArray } from "@discordkit/core/validations/boundedArray";
import { boundedInteger } from "@discordkit/core/validations/boundedInteger";
import { schema } from "@discordkit/core/validations/schema";
import { ComponentType } from "./ComponentType.js";
import { buttonSchema } from "./Button.js";
import { overflowMenuSchema } from "./OverflowMenu.js";
import { textDisplaySchema } from "./TextDisplay.js";
import { thumbnailSchema } from "./Thumbnail.js";

const _sectionSchema = v.object({
  /** `9` for section component */
  type: v.literal(ComponentType.Section),
  /** Optional identifier for component */
  id: v.exactOptional(boundedInteger()),
  /** One to three child components representing the content of the section that is contextually associated to the accessory */
  components: boundedArray(textDisplaySchema, { max: 3 }),
  /** A thumbnail, a button or an overflow menu component, with a future possibility of adding more compatible components */
  accessory: v.union([thumbnailSchema, buttonSchema, overflowMenuSchema])
});

export interface Section extends v.InferOutput<typeof _sectionSchema> {}

/**
 * ### [Section](https://discord.com/developers/docs/components/reference#section)
 *
 * A Section is a top-level layout component that allows you to join text contextually with an accessory.
 *
 * Sections are only available in messages.
 *
 * > [!NOTE]
 * >
 * > To use this component, you need to send the message flag `1 << 15` (IS_COMPONENTS_V2) which can be activated on a per-message basis.
 *
 * > [!NOTE]
 * >
 * > Don't hardcode `components` to contain only text components. We may add other components in the future. Similarly, `accessory` may be expanded to include other components in the future.
 */
export const sectionSchema = schema<Section>(_sectionSchema);
