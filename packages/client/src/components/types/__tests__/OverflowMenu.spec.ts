import { describe, it, expect } from "vite-plus/test";
import * as v from "valibot";
import { ComponentType } from "../ComponentType.js";
import { overflowMenuSchema } from "../OverflowMenu.js";

const item = (customId: string) => ({
  type: ComponentType.MenuActionItem,
  customId,
  label: customId
});

const group = (size: number, prefix: string) => ({
  components: Array.from({ length: size }, (_, i) => item(`${prefix}${i}`))
});

const menu = (...sizes: number[]) => ({
  type: ComponentType.OverflowMenu,
  groups: sizes.map((size, i) => group(size, `g${i}-`))
});

describe(`overflowMenuSchema`, () => {
  it(`accepts 8 items split across groups`, () => {
    expect(v.safeParse(overflowMenuSchema, menu(4, 4)).success).toBe(true);
  });

  it(`rejects 9 items across groups even when every group is within its own limit`, () => {
    // Discord caps the whole menu at 8 items, however they are grouped. Each group allows up to 8 on its own, so only counting across the groups catches this before the API does.
    const result = v.safeParse(overflowMenuSchema, menu(5, 4));

    expect(result.success).toBe(false);
    expect(result.issues?.[0].message).toMatch(/at most 8 menu action items/);
    expect(result.issues?.[0].path?.map((entry) => entry.key)).toStrictEqual([
      `groups`
    ]);
  });

  it(`rejects a group with no items`, () => {
    // An empty group would draw a header over nothing; Discord requires at least one item per group.
    expect(v.safeParse(overflowMenuSchema, menu(0)).success).toBe(false);
  });

  it(`rejects a menu with no groups`, () => {
    expect(
      v.safeParse(overflowMenuSchema, {
        type: ComponentType.OverflowMenu,
        groups: []
      }).success
    ).toBe(false);
  });

  it(`rejects a group label over 80 characters`, () => {
    expect(
      v.safeParse(overflowMenuSchema, {
        type: ComponentType.OverflowMenu,
        groups: [{ ...group(1, `x`), label: `a`.repeat(81) }]
      }).success
    ).toBe(false);
  });
});
