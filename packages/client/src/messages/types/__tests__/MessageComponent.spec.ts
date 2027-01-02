import { describe, it, expect } from "vite-plus/test";
import * as v from "valibot";
import { messageComponentSchema } from "../MessageComponent.js";
import { ComponentType } from "../../../components/types/ComponentType.js";

describe(`messageComponentSchema`, () => {
  it(`accepts a Container of TextDisplay, MediaGallery and ActionRow`, () => {
    // The shape a Components V2 message actually takes. Previously
    // unsendable: the top level accepted only ActionRow, so every layout
    // component was modelled and exported but unreachable.
    const result = v.safeParse(messageComponentSchema, [
      {
        type: ComponentType.Container,
        accentColor: 0x2f_4b_6e,
        components: [
          {
            type: ComponentType.TextDisplay,
            content: `## Which hero is this?`
          },
          {
            type: ComponentType.MediaGallery,
            items: [
              {
                media: {
                  url: `https://cdn.steamstatic.com/apps/dota2/images/dota_react/heroes/antimage.png`
                }
              }
            ]
          },
          {
            type: ComponentType.ActionRow,
            components: [
              {
                type: ComponentType.Button,
                style: 2,
                label: `Anti-Mage`,
                customId: `vote:0`
              }
            ]
          }
        ]
      }
    ]);

    expect(result.success).toBe(true);
  });

  it(`still accepts a plain V1 action row`, () => {
    // Widening the top level must not stop V1 messages from validating.
    expect(
      v.safeParse(messageComponentSchema, [
        {
          type: ComponentType.ActionRow,
          components: [
            {
              type: ComponentType.Button,
              style: 2,
              label: `Yes`,
              customId: `yes`
            }
          ]
        }
      ]).success
    ).toBe(true);
  });

  it(`accepts a V1 action row holding a select menu`, () => {
    // A select menu can only be sent inside an action row. This also guards response parsing: real messages with a select row failed to parse while the action row took a select only as a bare object.
    expect(
      v.safeParse(messageComponentSchema, [
        {
          type: ComponentType.ActionRow,
          components: [
            {
              type: ComponentType.StringSelect,
              customId: `hero`,
              options: [{ label: `Anti-Mage`, value: `antimage` }]
            }
          ]
        }
      ]).success
    ).toBe(true);
  });
});

const text = (content: string) => ({
  type: ComponentType.TextDisplay,
  content
});

const container = (components: unknown[]) => ({
  type: ComponentType.Container,
  components
});

const button = (customId: string) => ({
  type: ComponentType.Button,
  style: 2,
  label: customId,
  customId
});

const texts = (count: number) =>
  Array.from({ length: count }, (_, i) => text(`Line ${i}`));

describe(`messageComponentSchema limits across the component tree`, () => {
  // Discord allows 40 components in a Components V2 message, counted across the whole tree, not just the top level. A payload over the limit used to validate here and then fail at the API, which is the failure this schema exists to catch early.

  it(`accepts 40 components counted with their nesting`, () => {
    // 1 container + 39 text displays = 40.
    expect(
      v.safeParse(messageComponentSchema, [container(texts(39))]).success
    ).toBe(true);
  });

  it(`rejects 41 components even when only one is at the top level`, () => {
    // 1 container + 40 text displays = 41. The old check counted 1.
    const result = v.safeParse(messageComponentSchema, [container(texts(40))]);

    expect(result.success).toBe(false);
    expect(result.issues?.[0].message).toMatch(/41 components/);
    expect(result.issues?.[0].message).toMatch(/at most 40/);
  });

  it(`counts the buttons inside action rows`, () => {
    // 1 container + 7 action rows + 35 buttons = 43. Counting rows but not their children would see 8.
    const rows = Array.from({ length: 7 }, (_, r) => ({
      type: ComponentType.ActionRow,
      components: Array.from({ length: 5 }, (_entry, b) => button(`r${r}b${b}`))
    }));

    expect(v.safeParse(messageComponentSchema, [container(rows)]).success).toBe(
      false
    );
  });

  it(`counts a section's accessory`, () => {
    // 1 container + 13 sections × (section + text + button accessory) + 1 text display = 41. Without the accessories it would be 28.
    const sections = Array.from({ length: 13 }, (_, i) => ({
      type: ComponentType.Section,
      components: [text(`Item ${i}`)],
      accessory: button(`open:${i}`)
    }));

    expect(
      v.safeParse(messageComponentSchema, [
        container([...sections, text(`Footer`)])
      ]).success
    ).toBe(false);
  });

  it(`accepts text displays totalling 4000 characters`, () => {
    expect(
      v.safeParse(messageComponentSchema, [
        text(`a`.repeat(2000)),
        text(`b`.repeat(2000))
      ]).success
    ).toBe(true);
  });

  it(`rejects text displays totalling more than 4000 characters, wherever they are nested`, () => {
    // Discord caps the combined length of every text display in a message at 4000 characters. Text inside containers and sections counts the same as text at the top level.
    const result = v.safeParse(messageComponentSchema, [
      text(`a`.repeat(1000)),
      container([
        text(`b`.repeat(1000)),
        {
          type: ComponentType.Section,
          components: [text(`c`.repeat(2001))],
          accessory: button(`more`)
        }
      ])
    ]);

    expect(result.success).toBe(false);
    expect(result.issues?.[0].message).toMatch(/4001 characters/);
    expect(result.issues?.[0].message).toMatch(/at most 4000/);
  });
});

const collapsible = (...itemSizes: number[]) => ({
  type: ComponentType.Collapsible,
  items: itemSizes.map((size, i) => ({
    label: `Item ${i}`,
    components: texts(size)
  }))
});

const overflowMenu = (items: number) => ({
  type: ComponentType.OverflowMenu,
  groups: [
    {
      components: Array.from({ length: items }, (_, i) => ({
        type: ComponentType.MenuActionItem,
        customId: `action:${i}`,
        label: `Action ${i}`
      }))
    }
  ]
});

const row = (components: unknown[]) => ({
  type: ComponentType.ActionRow,
  components
});

describe(`messageComponentSchema with the new layout and menu components`, () => {
  it(`accepts Discord's Collapsible example`, () => {
    const result = v.safeParse(messageComponentSchema, [
      text(`# Version 3.5 Released!`),
      text(
        `This version brings stability along with two new heros and one new stage.`
      ),
      {
        type: ComponentType.Collapsible,
        items: [
          {
            label: `New Content`,
            expanded: true,
            components: [
              text(
                `**👤 Bort:** a hoarder type hero - collects trash from the battlefield turning it into ammo`
              )
            ]
          },
          {
            label: `Fixes`,
            components: [text(`- Cows can't stack anymore`)]
          }
        ]
      }
    ]);

    expect(result.success).toBe(true);
  });

  it(`accepts Discord's Overflow Menu example`, () => {
    const result = v.safeParse(messageComponentSchema, [
      text(
        `User Anthony has violated the law of the server. Choose an action.`
      ),
      row([
        {
          type: ComponentType.Button,
          customId: `mute`,
          label: `Mute`,
          style: 1
        },
        {
          type: ComponentType.Button,
          customId: `warn`,
          label: `Warn`,
          style: 2
        },
        {
          type: ComponentType.OverflowMenu,
          groups: [
            {
              label: `Additional Actions`,
              components: [
                {
                  type: ComponentType.MenuActionItem,
                  customId: `kick`,
                  label: `Kick`,
                  style: 1
                },
                {
                  type: ComponentType.MenuActionItem,
                  customId: `ban`,
                  label: `Ban`,
                  style: 2
                }
              ]
            },
            {
              components: [
                {
                  type: ComponentType.MenuActionItem,
                  label: `View History`,
                  style: 3,
                  url: `https://discord.com/developers/docs`
                }
              ]
            }
          ]
        }
      ])
    ]);

    expect(result.success).toBe(true);
  });

  it(`accepts a Collapsible inside a Container`, () => {
    expect(
      v.safeParse(messageComponentSchema, [container([collapsible(1)])]).success
    ).toBe(true);
  });

  it(`rejects an overflow menu outside an action row or a section's accessory`, () => {
    // Discord only places an overflow menu in an action row or as a section's accessory; at the top level or directly in a container it is rejected.
    expect(v.safeParse(messageComponentSchema, [overflowMenu(1)]).success).toBe(
      false
    );
    expect(
      v.safeParse(messageComponentSchema, [container([overflowMenu(1)])])
        .success
    ).toBe(false);
  });
});

describe(`messageComponentSchema counts the new components toward the 40 limit`, () => {
  it(`counts the components inside a Collapsible's items`, () => {
    // 1 collapsible + 40 text displays in its items = 41. Counting the collapsible alone would see 1.
    const result = v.safeParse(messageComponentSchema, [collapsible(20, 20)]);

    expect(result.success).toBe(false);
    expect(result.issues?.[0].message).toMatch(/41 components/);
  });

  it(`does not count a Collapsible's items themselves`, () => {
    // 1 collapsible + 3 items × 13 text displays = 40. Counting the 3 items as components too would see 43 and reject a message Discord accepts.
    expect(
      v.safeParse(messageComponentSchema, [collapsible(13, 13, 13)]).success
    ).toBe(true);
  });

  it(`counts an overflow menu and each of its menu action items`, () => {
    // 3 text displays + 1 action row + 4 overflow menus × (menu + 8 items) = 40 accepted; one more text display = 41. Counting the menus but not their items would see 9 or 10.
    const menus = row(Array.from({ length: 4 }, () => overflowMenu(8)));

    expect(
      v.safeParse(messageComponentSchema, [...texts(3), menus]).success
    ).toBe(true);

    const result = v.safeParse(messageComponentSchema, [...texts(4), menus]);

    expect(result.success).toBe(false);
    expect(result.issues?.[0].message).toMatch(/41 components/);
  });

  it(`counts an overflow menu used as a section's accessory`, () => {
    // 1 section + 1 text + 1 menu + 8 items = 11, four times = 44. Counting the accessory but not the items inside it would see 12.
    const section = {
      type: ComponentType.Section,
      components: [text(`Report`)],
      accessory: overflowMenu(8)
    };

    expect(
      v.safeParse(messageComponentSchema, [section, section, section, section])
        .success
    ).toBe(false);
  });

  it(`accepts a message of only action rows that holds an overflow menu`, () => {
    // Overflow menus need IS_COMPONENTS_V2, but a V2 message may still be nothing but action rows, like Discord's example without its text.
    expect(
      v.safeParse(messageComponentSchema, [
        row([button(`mute`), overflowMenu(3)])
      ]).success
    ).toBe(true);
  });

  it(`still counts the overflow menus in a message of only action rows`, () => {
    // 1 row + 5 menus × (menu + 8 items) = 46. Without the 40 limit a row-only message could hold 46 components, because rows of plain buttons never get near it.
    expect(
      v.safeParse(messageComponentSchema, [
        row(Array.from({ length: 5 }, () => overflowMenu(8)))
      ]).success
    ).toBe(false);
  });

  it(`counts text displays inside a Collapsible toward the 4000 characters`, () => {
    const result = v.safeParse(messageComponentSchema, [
      text(`a`.repeat(2000)),
      {
        type: ComponentType.Collapsible,
        items: [{ label: `More`, components: [text(`b`.repeat(2001))] }]
      }
    ]);

    expect(result.success).toBe(false);
    expect(result.issues?.[0].message).toMatch(/4001 characters/);
  });
});
