import * as v from "valibot";
import { boundedInteger } from "@discordkit/core/validations/boundedInteger";
import { schema } from "@discordkit/core/validations/schema";
import { actionRowSchema } from "./ActionRow.js";
import { textDisplaySchema } from "./TextDisplay.js";
import { sectionSchema } from "./Section.js";
import { mediaGallerySchema } from "./MediaGallery.js";
import { separatorSchema } from "./Separator.js";
import { fileSchema } from "./File.js";
import { collapsibleSchema } from "./Collapsible.js";
import { ComponentType } from "./ComponentType.js";

const _containerSchema = v.object({
  /** `17` for container component */
  type: v.literal(ComponentType.Container),
  /** Optional identifier for component */
  id: v.exactOptional(boundedInteger()),
  /** Child components that are encapsulated within the Container */
  components: v.array(
    v.union([
      actionRowSchema,
      textDisplaySchema,
      sectionSchema,
      mediaGallerySchema,
      separatorSchema,
      fileSchema,
      collapsibleSchema
    ])
  ),
  /** Color for the accent on the container as RGB from `0x000000` to `0xFFFFFF` */
  accentColor: v.nullish(boundedInteger({ min: 0x00_00_00, max: 0xff_ff_ff })),
  /** Whether the container should be a spoiler (or blurred out). Defaults to `false`. */
  spoiler: v.exactOptional(v.boolean())
});

export interface Container extends v.InferOutput<typeof _containerSchema> {}

/**
 * ### [Container](https://discord.com/developers/docs/components/reference#container)
 *
 * A Container is a top-level layout component. Containers are visually distinct from surrounding components and have an optional customizable color bar.
 *
 * Containers are only available in messages.
 *
 * > [!NOTE]
 * >
 * > To use this component, you need to send the message flag `1 << 15` (IS_COMPONENTS_V2) which can be activated on a per-message basis.
 */
export const containerSchema = schema<Container>(_containerSchema);
