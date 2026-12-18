import { describe, expect, it } from "vite-plus/test";
import { ButtonStyle } from "@discordkit/client/components/types/ButtonStyle";
import { ComponentType } from "@discordkit/client/components/types/ComponentType";
import { MenuActionItemStyle } from "@discordkit/client/components/types/MenuActionItemStyle";
import type { MessageComponent } from "@discordkit/client/messages/types/MessageComponent";
import type { OverflowMenu } from "@discordkit/client/components/types/OverflowMenu";
import { ThumbnailSize } from "@discordkit/client/components/types/ThumbnailSize";
import type { SceneProps } from "../Scene.js";
import collapsibleStyles from "../Collapsible.module.css";
import colorStyles from "../ColorPicker.module.css";
import menuStyles from "../MenuPopout.module.css";
import overflowStyles from "../OverflowMenu.module.css";
import thumbnailStyles from "../Thumbnail.module.css";
import {
  byClass,
  dark,
  expectColor,
  find,
  mountComponents,
  mountScene
} from "./mount.js";

/**
 * The components Discord added on 2026-12-17, against the four pictures in Discord's component reference (dark theme, desktop) and the stylesheet of web build 697750. Each value here is one a person reviewing a card would notice if it moved: whether an item is open, the size of the overflow button and where its menu opens, the colour a picker shows, and how large a thumbnail is.
 */

const v2 = 32_768;
const box = (element: Element): DOMRect => element.getBoundingClientRect();
const style = (element: Element): CSSStyleDeclaration =>
  getComputedStyle(element);
const text = (content: string) =>
  ({ type: ComponentType.TextDisplay, content }) as const;

const collapsible = (expanded = false): MessageComponent[number] =>
  ({
    type: ComponentType.Collapsible,
    items: [
      {
        label: `New Content`,
        description: `Two heroes and a stage`,
        expanded: true,
        components: [text(`Open body`)]
      },
      { label: `Fixes`, expanded, components: [text(`Closed body`)] }
    ]
  }) as never;

describe(`a collapsible`, () => {
  it(`draws an item's components only when it is open, as the message first shows it`, () => {
    const root = mountComponents([collapsible()]);
    expect(root.textContent).toContain(`Open body`);
    expect(root.textContent).toContain(`Fixes`);
    expect(root.textContent).not.toContain(`Closed body`);
  });

  it(`turns a closed item's chevron to point right, and an open one's down`, () => {
    const root = mountComponents([collapsible()]);
    const [open, closed] = root.querySelectorAll(
      byClass(collapsibleStyles.chevron)
    );
    expect(style(open).transform).toBe(`none`);
    expect(closed.matches(byClass(collapsibleStyles.chevronCollapsed))).toBe(
      true
    );
    expect(style(closed).transform).not.toBe(`none`);
  });

  it(`draws every item open when the scene expands collapsibles, for reviewing what a reader can open`, () => {
    const root = mountComponents([collapsible()], { expandCollapsibles: true });
    expect(root.textContent).toContain(`Closed body`);
  });

  it(`draws a box of its own at the top level, and none inside a container, whose card already is one`, () => {
    const top = find(
      mountComponents([collapsible()]),
      byClass(collapsibleStyles.collapsibleGroup)
    );
    expect(style(top).borderTopWidth).toBe(`1px`);
    expectColor(style(top).backgroundColor, dark.backgroundSurfaceHigh);
    const inside = find(
      mountComponents([
        {
          type: ComponentType.Container,
          components: [collapsible(), text(`after`)]
        } as never
      ]),
      byClass(collapsibleStyles.collapsibleGroup)
    );
    expect(style(inside).borderTopWidth).toBe(`0px`);
    expect(style(inside).backgroundColor).toBe(`rgba(0, 0, 0, 0)`);
  });

  it(`draws the label at 14px in the default text colour and the description under it in the muted one`, () => {
    const root = mountComponents([collapsible()]);
    const label = find(root, byClass(collapsibleStyles.label));
    const description = find(root, byClass(collapsibleStyles.description));
    expect(style(label).fontSize).toBe(`14px`);
    expectColor(style(label).color, dark.textDefault);
    expectColor(style(description).color, dark.textMuted);
    expect(box(description).top).toBeGreaterThanOrEqual(box(label).bottom);
  });
});

const menu: OverflowMenu = {
  type: ComponentType.OverflowMenu,
  id: 5,
  groups: [
    {
      label: `Additional Actions`,
      components: [
        {
          type: ComponentType.MenuActionItem,
          customId: `kick`,
          label: `Kick`,
          style: MenuActionItemStyle.Default
        },
        {
          type: ComponentType.MenuActionItem,
          customId: `ban`,
          label: `Ban`,
          style: MenuActionItemStyle.Danger
        }
      ]
    },
    {
      components: [
        {
          type: ComponentType.MenuActionItem,
          label: `View History`,
          style: MenuActionItemStyle.Link,
          url: `https://example.com`
        }
      ]
    }
  ]
};

const menuScene = (openSelect?: number): SceneProps => ({
  messages: [
    {
      ...(openSelect === undefined ? {} : { openSelect }),
      payload: {
        flags: v2,
        components: [
          {
            type: ComponentType.ActionRow,
            components: [
              {
                type: ComponentType.Button,
                style: ButtonStyle.Primary,
                label: `Mute`,
                customId: `mute`
              },
              menu
            ]
          }
        ]
      }
    }
  ]
});

describe(`an overflow menu`, () => {
  it(`is a square 32px secondary button holding three dots, beside the row's buttons`, () => {
    const root = mountScene(menuScene());
    const button = find(root, byClass(overflowStyles.overflowMenu));
    expect(box(button).width).toBe(32);
    expect(box(button).height).toBe(32);
    expectColor(style(button).backgroundColor, dark.secondaryButton);
    expect(button.getAttribute(`aria-label`)).toBe(`More actions`);
    // Closed, its actions are not drawn.
    expect(root.textContent).not.toContain(`Kick`);
  });

  it(`opens 8px below its button, lined up with its left edge, when the scene names its id`, () => {
    const root = mountScene(menuScene(5));
    const button = find(root, byClass(overflowStyles.overflowMenu));
    const list = find(root, byClass(menuStyles.menu));
    expect(box(list).top - box(button).bottom).toBeCloseTo(8, 0);
    expect(box(list).left).toBeCloseTo(box(button).left, 0);
    expectColor(style(list).backgroundColor, dark.backgroundSurfaceHigher);
  });

  it(`draws a group's label muted, a danger action red, a line between groups and an arrow on a link action`, () => {
    const root = mountScene(menuScene(5));
    expectColor(
      style(find(root, byClass(menuStyles.groupLabel))).color,
      dark.textMuted
    );
    const labels = [...root.querySelectorAll(byClass(menuStyles.label))];
    expect(labels.map((label) => label.textContent)).toEqual([
      `Kick`,
      `Ban`,
      `View History`
    ]);
    expectColor(style(labels[0]).color, dark.textStrong);
    expect(style(labels[1]).color).not.toBe(style(labels[0]).color);
    expect(root.querySelectorAll(byClass(menuStyles.separator))).toHaveLength(
      1
    );
    expect(
      root.querySelectorAll(byClass(menuStyles.iconContainer))
    ).toHaveLength(1);
  });
});

const pickerModal = (color?: number, required = false): SceneProps => ({
  messages: [],
  modal: {
    ...(color === undefined ? {} : { values: { banner: color } }),
    payload: {
      customId: `team`,
      title: `Team Setup`,
      components: [
        {
          type: ComponentType.Label,
          label: `Banner color`,
          component: {
            type: ComponentType.ColorPicker,
            customId: `banner`,
            required
          }
        }
      ]
    }
  }
});

describe(`a color picker`, () => {
  it(`shows the chosen colour as a swatch and its hex code in capitals`, () => {
    const root = mountScene(pickerModal(0xd1_92_45));
    const swatch = find(root, byClass(colorStyles.swatch));
    expectColor(style(swatch).backgroundColor, [209, 146, 69]);
    expect(find(root, byClass(colorStyles.value)).textContent).toBe(`#D19245`);
    const trigger = find(root, byClass(colorStyles.trigger));
    expect(box(trigger).height).toBe(40);
  });

  it(`offers to clear an optional picker's colour, and not a required one's, which cannot be left empty`, () => {
    expect(
      mountScene(pickerModal(0xd1_92_45)).querySelector(
        byClass(colorStyles.clear)
      )
    ).not.toBeNull();
    expect(
      mountScene(pickerModal(0xd1_92_45, true)).querySelector(
        byClass(colorStyles.clear)
      )
    ).toBeNull();
  });

  it(`draws an empty swatch and no hex code when nothing is chosen`, () => {
    const root = mountScene(pickerModal());
    expect(root.querySelector(byClass(colorStyles.emptySwatch))).not.toBeNull();
    expect(find(root, byClass(colorStyles.value)).textContent).toBe(``);
    expect(root.querySelector(byClass(colorStyles.clear))).toBeNull();
  });
});

const sizedSection = (size?: ThumbnailSize) =>
  ({
    type: ComponentType.Section,
    components: [text(`x`)],
    accessory: {
      type: ComponentType.Thumbnail,
      media: { url: `https://cdn.example/a.png` },
      ...(size === undefined ? {} : { size })
    }
  }) as never;

const sizes = [
  undefined,
  ThumbnailSize.Large,
  ThumbnailSize.MediumResponsive,
  ThumbnailSize.Medium,
  ThumbnailSize.Small
] as const;

const widths = (layout: SceneProps[`layout`]): number[] => {
  const root = mountComponents(sizes.map(sizedSection), { layout });
  return [...root.querySelectorAll(byClass(thumbnailStyles.thumbnail))].map(
    (element) => box(element).width
  );
};

describe(`a thumbnail's size`, () => {
  it(`is 85, 85, 60, 60 and 40px on desktop, as the reference's wide picture measures them`, () => {
    expect(widths(`desktop`)).toEqual([85, 85, 60, 60, 40]);
  });

  it(`takes the responsive sizes one step down in the iOS layout, as the reference's narrow picture does`, () => {
    expect(widths(`ios`)).toEqual([60, 85, 40, 60, 40]);
  });
});
