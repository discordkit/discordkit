import * as v from "valibot";
import { boundedInteger } from "@discordkit/core/validations/boundedInteger";
import { boundedString } from "@discordkit/core/validations/boundedString";
import { schema } from "@discordkit/core/validations/schema";
import { ComponentType } from "./ComponentType.js";

const _colorPickerSchema = v.object({
  /** `28` for a Color Picker */
  type: v.literal(ComponentType.ColorPicker),
  /** Optional identifier for component */
  id: v.exactOptional(boundedInteger()),
  /** Developer-defined identifier for the input; 1-100 characters */
  customId: boundedString({ min: 1, max: 100 }),
  /** Whether a color is required to submit the modal (defaults to `true`) */
  required: v.exactOptional(v.boolean()),
  /** Color that is pre-selected when the modal opens, from `0x000000` (`0`) to `0xFFFFFF` (`16777215`) */
  default: v.exactOptional(boundedInteger({ min: 0x00_00_00, max: 0xff_ff_ff }))
});

export interface ColorPicker extends v.InferOutput<typeof _colorPickerSchema> {}

/**
 * ### [Color Picker](https://discord.com/developers/docs/components/reference#color-picker)
 *
 * A Color Picker is an interactive component that allows users to choose a color in modals. Color Pickers are available in modals and must be placed inside a {@link Label}.
 *
 * Colors are represented as an RGB integer from `0x000000` (`0`) to `0xFFFFFF` (`16777215`). Transparency isn't supported.
 */
export const colorPickerSchema = schema<ColorPicker>(_colorPickerSchema);
