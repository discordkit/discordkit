import { describe, it, expect } from "vite-plus/test";
import * as v from "valibot";
import { collapsibleSchema } from "../Collapsible.js";
import { ComponentType } from "../ComponentType.js";
import { containerSchema } from "../Container.js";

const text = (content: string) => ({
  type: ComponentType.TextDisplay,
  content
});

const collapsible = (items: unknown[]) => ({
  type: ComponentType.Collapsible,
  items
});

const item = (label: string, components: unknown[] = [text(label)]) => ({
  label,
  components
});

const items = (count: number) =>
  Array.from({ length: count }, (_, i) => item(`Item ${i}`));

describe(`collapsibleSchema`, () => {
  it(`accepts up to 10 items and rejects an 11th`, () => {
    expect(v.safeParse(collapsibleSchema, collapsible(items(10))).success).toBe(
      true
    );
    expect(v.safeParse(collapsibleSchema, collapsible(items(11))).success).toBe(
      false
    );
  });

  it(`rejects an item with no components`, () => {
    // An item exists to show components when expanded; Discord requires at least one.
    expect(
      v.safeParse(collapsibleSchema, collapsible([item(`Empty`, [])])).success
    ).toBe(false);
  });

  it(`rejects a Collapsible nested in a Collapsible`, () => {
    // Discord does not allow a Collapsible inside another one. Accepting it here would only move the failure to the API call.
    expect(
      v.safeParse(
        collapsibleSchema,
        collapsible([item(`Outer`, [collapsible([item(`Inner`)])])])
      ).success
    ).toBe(false);
  });

  it(`keeps an item's description and expanded state`, () => {
    // Both are optional; dropping them would send an item that renders collapsed and without its description, unlike what was written.
    const result = v.safeParse(
      collapsibleSchema,
      collapsible([
        { ...item(`Fixes`), description: `What changed`, expanded: true }
      ])
    );

    expect(result.output).toMatchObject({
      items: [{ description: `What changed`, expanded: true }]
    });
  });

  it(`rejects a label over 100 characters`, () => {
    expect(
      v.safeParse(collapsibleSchema, collapsible([item(`a`.repeat(101))]))
        .success
    ).toBe(false);
  });
});

describe(`containerSchema with a Collapsible`, () => {
  it(`accepts a Collapsible inside a Container`, () => {
    // Discord allows a Collapsible at the top level of a message and inside a Container, so a container holding one must validate.
    expect(
      v.safeParse(containerSchema, {
        type: ComponentType.Container,
        components: [collapsible([item(`Details`)])]
      }).success
    ).toBe(true);
  });
});
