import { fileURLToPath } from "node:url";
import { ButtonStyle } from "@discordkit/client/components/types/ButtonStyle";
import { ComponentType } from "@discordkit/client/components/types/ComponentType";
import { MenuActionItemStyle } from "@discordkit/client/components/types/MenuActionItemStyle";
import type { Section } from "@discordkit/client/components/types/Section";
import { ThumbnailSize } from "@discordkit/client/components/types/ThumbnailSize";
import { MessageFlag } from "@discordkit/client/messages/types/MessageFlag";
import type { Scene } from "../scene.js";

/**
 * The components Discord added on 2026-12-17 (Collapsible, Overflow Menu, Menu Action Item, Color Picker) and the Thumbnail's `size`. The first three scenes are the component reference's own examples, as published, so lint and the renderer are held to exactly what Discord documents; the rest are invented, with generated pictures from `./assets`.
 */

const v2 = MessageFlag.IS_COMPONENTS_V2;

/** The app the reference's pictures show posting each example. */
const app = `1311000000000000601`;

/** A file in `./assets`, as an absolute path, since the renderer reads these pictures from disk. */
const asset = (name: string): string =>
  fileURLToPath(new URL(`./assets/${name}`, import.meta.url));

const context: Scene[`context`] = {
  users: { [app]: { name: `Layout Demo`, bot: true } },
  attachments: {
    "square-128.png": { path: asset(`square-128.png`) },
    "square-128-b.png": { path: asset(`square-128-b.png`) },
    "square-128-c.png": { path: asset(`square-128-c.png`) },
    "square-128-d.png": { path: asset(`square-128-d.png`) },
    "icon-32.png": { path: asset(`icon-32.png`) }
  }
};

const now = `2026-12-17T17:49:00Z`;

/** The reference's Collapsible example: a changelog whose first item is open and second closed. */
export const discordCollapsible: Scene = {
  now,
  context,
  messages: [
    {
      author: app,
      payload: {
        flags: v2,
        components: [
          {
            type: ComponentType.TextDisplay,
            content: `# Version 3.5 Released!`
          },
          {
            type: ComponentType.TextDisplay,
            content: `This version brings stability along with two new heros and one new stage.`
          },
          {
            type: ComponentType.Collapsible,
            items: [
              {
                label: `New Content`,
                expanded: true,
                components: [
                  {
                    type: ComponentType.TextDisplay,
                    content: `**👤 Bort:** a hoarder type hero - collects trash from the battlefield turning it into ammo\n**👤 Morg:** a shoveler type hero - digs for loot\n\n**🗺️ Scar:** a wasteland map - pay attention to the sun, flares will burn everything out of cover regularly`
                  }
                ]
              },
              {
                label: `Fixes`,
                components: [
                  {
                    type: ComponentType.TextDisplay,
                    content: `- Cows can't stack anymore\n- Imbibed pop cans count as trash\n- Fixed archer's speed bug\n- Bugs can interrupt attacks`
                  }
                ]
              }
            ]
          }
        ]
      }
    }
  ]
};

/** The reference's Overflow Menu example, with its menu drawn open as the reference's picture shows it. The example has no `id`; one is added so `openSelect` can name the menu. */
export const discordOverflowMenu: Scene = {
  now,
  context,
  messages: [
    {
      author: app,
      openSelect: 1,
      payload: {
        flags: v2,
        components: [
          {
            type: ComponentType.TextDisplay,
            content: `User Anthony has violated the law of the server. Choose an action.`
          },
          {
            type: ComponentType.ActionRow,
            components: [
              {
                type: ComponentType.Button,
                customId: `mute`,
                label: `Mute`,
                style: ButtonStyle.Primary
              },
              {
                type: ComponentType.Button,
                customId: `warn`,
                label: `Warn`,
                style: ButtonStyle.Secondary
              },
              {
                type: ComponentType.OverflowMenu,
                id: 1,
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
                        url: `https://discord.com/developers/docs`
                      }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      }
    }
  ]
};

/** The reference's Color Picker example: a required picker with a starting colour and an optional one without, here with the second picked as the reference's picture shows it (#D19245). */
export const discordColorPicker: Scene = {
  now,
  context,
  messages: [],
  modal: {
    author: app,
    values: { banner_color: 0xd1_92_45 },
    payload: {
      customId: `team_setup`,
      title: `Team Setup`,
      components: [
        {
          type: ComponentType.Label,
          id: 1,
          label: `Accent color`,
          description: `Used on your team's cards.`,
          component: {
            type: ComponentType.ColorPicker,
            id: 2,
            customId: `accent_color`,
            required: true,
            default: 0x58_65_f2
          }
        },
        {
          type: ComponentType.Label,
          id: 3,
          label: `Banner color`,
          description: `Leave blank to use the accent color.`,
          component: {
            type: ComponentType.ColorPicker,
            id: 4,
            customId: `banner_color`,
            required: false
          }
        }
      ]
    }
  }
};

/** A section of a heading and a line naming the size, with a thumbnail of that size. */
const sized = (
  name: string,
  size: ThumbnailSize | undefined,
  picture: string
): Section => ({
  type: ComponentType.Section,
  components: [
    {
      type: ComponentType.TextDisplay,
      content: `### ${name}\nsize: ${String(size ?? ThumbnailSize.LargeResponsive)}`
    }
  ],
  accessory: {
    type: ComponentType.Thumbnail,
    ...(size === undefined ? {} : { size }),
    media: { url: `attachment://${picture}` }
  }
});

/** Each thumbnail size, as the reference's thumbnail-sizes picture lays them out: the default first, written by leaving `size` out. */
export const thumbnailSizes: Scene = {
  now,
  context,
  messages: [
    {
      author: app,
      payload: {
        flags: v2,
        components: [
          { type: ComponentType.TextDisplay, content: `## Thumbnail sizes` },
          sized(`LARGE_RESPONSIVE`, undefined, `square-128.png`),
          sized(`LARGE`, ThumbnailSize.Large, `square-128-b.png`),
          sized(
            `MEDIUM_RESPONSIVE`,
            ThumbnailSize.MediumResponsive,
            `square-128-c.png`
          ),
          sized(`MEDIUM`, ThumbnailSize.Medium, `square-128-d.png`),
          sized(`SMALL`, ThumbnailSize.Small, `square-128.png`)
        ]
      }
    }
  ]
};

/** Every new component in one message: a collapsible in a container holding a section with an overflow menu as its accessory, a row of buttons ending in an overflow menu with an emoji, a described and a disabled action, and a top-level collapsible with an item left closed. */
export const newComponentsSheet: Scene = {
  now,
  context,
  messages: [
    {
      author: app,
      payload: {
        flags: v2,
        components: [
          {
            type: ComponentType.Container,
            components: [
              { type: ComponentType.TextDisplay, content: `## Patch notes` },
              {
                type: ComponentType.Collapsible,
                items: [
                  {
                    label: `Balance`,
                    description: `Numbers moved for three heroes and one stage`,
                    expanded: true,
                    components: [
                      {
                        type: ComponentType.TextDisplay,
                        content: `- Archer range 12 → 11\n- Shoveler dig time 3s → 2.5s`
                      },
                      {
                        type: ComponentType.Section,
                        components: [
                          {
                            type: ComponentType.TextDisplay,
                            content: `**Scar** gets a new sun cycle.`
                          }
                        ],
                        accessory: {
                          type: ComponentType.OverflowMenu,
                          groups: [
                            {
                              components: [
                                {
                                  type: ComponentType.MenuActionItem,
                                  customId: `scar_details`,
                                  label: `Details`,
                                  description: `Open the stage notes`,
                                  style: MenuActionItemStyle.Default
                                },
                                {
                                  type: ComponentType.MenuActionItem,
                                  label: `Wiki`,
                                  style: MenuActionItemStyle.Link,
                                  url: `https://example.com/scar`
                                }
                              ]
                            }
                          ]
                        }
                      }
                    ]
                  },
                  {
                    label: `Known issues`,
                    description: `Still being worked on; a fix is planned for the next patch`,
                    components: [
                      {
                        type: ComponentType.TextDisplay,
                        content: `- Pop cans sometimes float`
                      }
                    ]
                  }
                ]
              },
              {
                type: ComponentType.ActionRow,
                components: [
                  {
                    type: ComponentType.Button,
                    customId: `upvote`,
                    label: `Upvote`,
                    style: ButtonStyle.Success
                  },
                  {
                    type: ComponentType.OverflowMenu,
                    id: 7,
                    groups: [
                      {
                        label: `Moderation`,
                        components: [
                          {
                            type: ComponentType.MenuActionItem,
                            customId: `pin`,
                            label: `Pin notes`,
                            emoji: { name: `📌` },
                            style: MenuActionItemStyle.Default
                          },
                          {
                            type: ComponentType.MenuActionItem,
                            customId: `remove`,
                            label: `Remove notes`,
                            style: MenuActionItemStyle.Danger,
                            disabled: true
                          }
                        ]
                      }
                    ]
                  }
                ]
              }
            ]
          },
          {
            type: ComponentType.Collapsible,
            items: [
              {
                label: `Thumbnail sizes`,
                expanded: true,
                components: [
                  sized(`SMALL`, ThumbnailSize.Small, `square-128.png`),
                  sized(`MEDIUM`, ThumbnailSize.Medium, `square-128-b.png`)
                ]
              },
              {
                label: `Closed item`,
                components: [
                  {
                    type: ComponentType.TextDisplay,
                    content: `Hidden until expanded`
                  }
                ]
              }
            ]
          }
        ]
      }
    }
  ]
};

/** Every scene above, for specs that hold each to the same rule. */
export const newComponentScenes = {
  discordCollapsible,
  discordOverflowMenu,
  discordColorPicker,
  thumbnailSizes,
  newComponentsSheet
} as const;
