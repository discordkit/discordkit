import { describe, it, expect } from "vite-plus/test";
import * as v from "valibot";
import { sectionSchema } from "../Section.js";
import { ComponentType } from "../ComponentType.js";

describe(`sectionSchema`, () => {
  it(`names the accessory as Discord does`, () => {
    // Discord names this field `accessory`; the misspelling serialised to a
    // field Discord drops, so a Section could never render its accessory.
    const result = v.safeParse(sectionSchema, {
      type: ComponentType.Section,
      components: [{ type: ComponentType.TextDisplay, content: `Hello` }],
      accessory: {
        type: ComponentType.Button,
        style: 2,
        label: `Go`,
        customId: `go`
      }
    });

    expect(result.success).toBe(true);
  });

  it(`accepts an overflow menu as the accessory`, () => {
    // Discord allows an Overflow Menu as a Section's accessory as well as a thumbnail or a button; a section offering more actions beside its text must validate.
    expect(
      v.safeParse(sectionSchema, {
        type: ComponentType.Section,
        components: [{ type: ComponentType.TextDisplay, content: `Hello` }],
        accessory: {
          type: ComponentType.OverflowMenu,
          groups: [
            {
              components: [
                {
                  type: ComponentType.MenuActionItem,
                  customId: `report`,
                  label: `Report`
                }
              ]
            }
          ]
        }
      }).success
    ).toBe(true);
  });
});
