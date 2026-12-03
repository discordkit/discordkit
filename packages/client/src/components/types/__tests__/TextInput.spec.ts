import { describe, it, expect } from "vite-plus/test";
import * as v from "valibot";
import { textInputSchema } from "../TextInput.js";
import { ComponentType } from "../ComponentType.js";
import { TextInputStyle } from "../TextInputStyle.js";

const textInput = (value: string) => ({
  type: ComponentType.TextInput,
  customId: `nickname`,
  style: TextInputStyle.Short,
  required: false,
  value
});

describe(`textInputSchema value`, () => {
  it(`accepts an empty pre-filled value`, () => {
    // Discord gives `value` only a maximum ("Pre-filled value for this component; max 4000 characters"), where `custom_id` is "1-100 characters". A modal re-opened with what the user last entered passes back an optional field they left blank as `""`, and that modal failed validation.
    expect(v.safeParse(textInputSchema, textInput(``)).success).toBe(true);
  });

  it(`still rejects a pre-filled value over 4000 characters`, () => {
    // The maximum is Discord's; dropping the minimum must not drop it.
    expect(
      v.safeParse(textInputSchema, textInput(`a`.repeat(4001))).success
    ).toBe(false);
  });
});
