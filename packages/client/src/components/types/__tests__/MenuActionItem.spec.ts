import { describe, it, expect, expectTypeOf } from "vite-plus/test";
import * as v from "valibot";
import { componentSchema } from "../Component.js";
import { ComponentType } from "../ComponentType.js";
import {
  type LinkMenuActionItem,
  menuActionItemSchema
} from "../MenuActionItem.js";
import { MenuActionItemStyle } from "../MenuActionItemStyle.js";

// The three items of the Overflow Menu example in Discord's component reference, camel-cased the way the client sends them.
const kick = {
  type: ComponentType.MenuActionItem,
  customId: `kick`,
  label: `Kick`,
  style: MenuActionItemStyle.Default
};

const ban = {
  type: ComponentType.MenuActionItem,
  customId: `ban`,
  label: `Ban`,
  style: MenuActionItemStyle.Danger
};

const history = {
  type: ComponentType.MenuActionItem,
  label: `View History`,
  style: MenuActionItemStyle.Link,
  url: `https://discord.com/developers/docs`
};

describe(`menuActionItemSchema`, () => {
  it.each([
    [`default`, kick],
    [`danger`, ban],
    [`link`, history]
  ])(`accepts the %s item from Discord's example`, (_, item) => {
    expect(v.safeParse(menuActionItemSchema, item).success).toBe(true);
  });

  it(`accepts an item without a style as a Default item`, () => {
    // `style` defaults to Default, so the commonest item is just a label and a custom ID; requiring the style would reject what Discord accepts.
    const { style: _, ...item } = kick;
    expect(v.safeParse(menuActionItemSchema, item).success).toBe(true);
  });

  it(`rejects a Default or Danger item without a custom ID`, () => {
    // Discord identifies the clicked item to your app by its custom ID; an item without one could never be told apart, so Discord rejects it.
    const { customId: _, ...item } = ban;
    expect(v.safeParse(menuActionItemSchema, item).success).toBe(false);
  });

  it(`rejects a Default or Danger item that also has a URL`, () => {
    // Only link items navigate. Stripping the URL silently would send a different item than the one written, so it has to fail, and say why.
    const result = v.safeParse(menuActionItemSchema, {
      ...kick,
      url: `https://example.com`
    });

    expect(result.success).toBe(false);
    expect(result.issues?.[0].message).toMatch(/no `url`/);
  });

  it(`rejects a link item without a URL`, () => {
    const { url: _, ...item } = history;
    expect(v.safeParse(menuActionItemSchema, item).success).toBe(false);
  });

  it(`rejects a link item that also has a custom ID`, () => {
    // A link item sends no interaction, so Discord rejects a custom ID on it rather than ignore it.
    const result = v.safeParse(menuActionItemSchema, {
      ...history,
      customId: `history`
    });

    expect(result.success).toBe(false);
    expect(result.issues?.[0].message).toMatch(/no `customId`/);
  });

  it(`rejects a link URL over 512 characters`, () => {
    expect(
      v.safeParse(menuActionItemSchema, {
        ...history,
        url: `https://example.com/${`a`.repeat(493)}`
      }).success
    ).toBe(false);
  });

  it(`applies the same rules when validated as a component by its type`, () => {
    // `componentSchema` dispatches on `type` and then on `style`; the nested dispatch must still tell a link item from the others.
    expect(v.safeParse(componentSchema, history).success).toBe(true);
    expect(
      v.safeParse(componentSchema, { ...history, customId: `history` }).success
    ).toBe(false);
  });

  it(`types a link item's URL as required`, () => {
    // Code that builds a link item is checked against this type, so leaving out the URL fails at compile time, not at the API.
    expectTypeOf<LinkMenuActionItem[`url`]>().toEqualTypeOf<string>();
  });
});
