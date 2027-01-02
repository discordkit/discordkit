import { describe, it, expect } from "vite-plus/test";
import * as v from "valibot";
import { colorPickerSchema } from "../ColorPicker.js";
import { ComponentType } from "../ComponentType.js";
import { labelSchema } from "../Label.js";

const picker = (fields: Record<string, unknown> = {}) => ({
  type: ComponentType.ColorPicker,
  customId: `accent_color`,
  ...fields
});

describe(`colorPickerSchema`, () => {
  it.each([0x00_00_00, 0x58_65_f2, 0xff_ff_ff])(
    `accepts the default color %i, within RGB`,
    (color) => {
      expect(
        v.safeParse(colorPickerSchema, picker({ default: color })).success
      ).toBe(true);
    }
  );

  it.each([-1, 0x1_00_00_00, 1.5])(
    `rejects the default color %d, outside RGB`,
    (color) => {
      // Colors are RGB integers from 0x000000 to 0xFFFFFF with no transparency; anything else is a value Discord cannot pre-select.
      expect(
        v.safeParse(colorPickerSchema, picker({ default: color })).success
      ).toBe(false);
    }
  );

  it(`keeps \`required: false\``, () => {
    // A picker is required unless told otherwise; dropping `false` would force a color the developer meant to leave optional.
    expect(
      v.safeParse(colorPickerSchema, picker({ required: false })).output
    ).toMatchObject({ required: false });
  });

  it(`is accepted inside a Label, where Discord requires it to be`, () => {
    // Discord's modal example: a Label around a Color Picker with a default.
    expect(
      v.safeParse(labelSchema, {
        type: ComponentType.Label,
        id: 1,
        label: `Accent color`,
        description: `Used on your team's cards.`,
        component: picker({ id: 2, required: true, default: 5_793_266 })
      }).success
    ).toBe(true);
  });
});
