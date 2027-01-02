import { isObject } from "@discordkit/core/utils/isObject";
import { ButtonStyle } from "@discordkit/client/components/types/ButtonStyle";
import { ComponentType } from "@discordkit/client/components/types/ComponentType";
import { MenuActionItemStyle } from "@discordkit/client/components/types/MenuActionItemStyle";
import {
  componentName,
  isComponentsV2,
  selectTypes,
  supportedComponents
} from "../../components.js";
import type { Path, PathSegment } from "../../findings.js";
import { colorToHex } from "../../format/color.js";
import {
  maxActionRowButtons,
  maxClassicActionRows,
  maxCollapsibleItems,
  maxEmbeds,
  maxModalComponents,
  maxOverflowMenuGroups,
  maxOverflowMenuItems,
  maxSectionComponents
} from "../../lint/limits.js";
import type { Scene, SceneMessage } from "../../scene.js";
import { pathKey, valueAt } from "./paths.js";

/**
 * The scene as the editor's component tree sees it: every message, embed and component, nested as the payload nests them, each with a short summary of what it holds, and for each one the children Discord allows inside it.
 *
 * Which component types may sit where comes from `supportedComponents` in `components.ts`, the one list the renderer and lint already share. This file adds only Discord's counting rules (five buttons and overflow menus to a row, one select to a row and nothing beside it, three text displays to a section, ten items to a collapsible, eight groups and eight actions to an overflow menu, five rows and ten embeds on a classic message), each from `lint/limits.ts`, and that only a Components V2 message holds an overflow menu.
 */

/** What can be added to a list: a component type, an embed on a classic message, an item of a collapsible, or a group of an overflow menu. */
export type ChildType =
  | ComponentType
  | `embed`
  | `collapsibleItem`
  | `menuGroup`;

/** A collapsible's items and an overflow menu's groups hold components but are not components themselves, so they are nodes of their own kinds. */
export type NodeKind =
  | `message`
  | `modal`
  | `component`
  | `embed`
  | `accessory`
  | `collapsibleItem`
  | `menuGroup`;

export interface TreeNode {
  /** The node's path as a field name, also its id in the tree. */
  id: string;
  path: Path;
  kind: NodeKind;
  /** The component's type, for a component or accessory. */
  type?: ComponentType;
  /** What it is: "Text Display", "Embed", "Message 1". */
  name: string;
  /** What it holds, in a few words: a text's first line, a button's label. */
  summary: string;
  children: TreeNode[];
}

/** A place a new child can go, and whether it can go there now. */
export interface ChildSlot {
  type: ChildType;
  /** The list the child is added to. */
  list: Path;
  /** Why it cannot be added here now, when it cannot. */
  unavailable?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  isObject(value);

/** Whether a component type is one of the five select menus. */
export const isSelectType = (type: unknown): boolean =>
  selectTypes.some((select) => select === type);

/** A list of child components as an array, accepting the bare object a file can hold where Discord expects an array, so the tree still shows that child. */
export const asList = (value: unknown): Array<Record<string, unknown>> =>
  (Array.isArray(value) ? value : isRecord(value) ? [value] : []).filter(
    isRecord
  );

const stringAt = (value: Record<string, unknown>, key: string): string =>
  typeof value[key] === `string` ? value[key] : ``;

/** The last part of a URL or `attachment://` reference: what a person recognises a file by. */
export const fileName = (url: string): string =>
  url.startsWith(`attachment://`)
    ? url.slice(`attachment://`.length)
    : (url.split(/[?#]/)[0].split(`/`).at(-1) ?? url);

const shorten = (text: string, max = 44): string =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

/** A markdown text's first line that says something, without the markers that only style it. */
export const firstLine = (text: string): string => {
  const line =
    text
      .split(`\n`)
      .map((candidate) =>
        candidate
          .replace(/^\s*(?:-#|#{1,3}|>{1,3}|[-*]|\d+\.)\s+/, ``)
          .replaceAll(/(?:\*\*|__|~~|\|\||\*|_|`)/g, ``)
          .trim()
      )
      .find((candidate) => candidate !== ``) ?? ``;
  return shorten(line);
};

const plural = (count: number, one: string, many = `${one}s`): string =>
  `${String(count)} ${count === 1 ? one : many}`;

export const buttonStyleName = (style: unknown): string =>
  typeof style === `number` && typeof ButtonStyle[style] === `string`
    ? ButtonStyle[style]
    : `style ${String(style)}`;

/** A Menu Action Item's style by name; without one it is Discord's default, Default. */
export const menuItemStyleName = (style: unknown): string =>
  style === undefined
    ? MenuActionItemStyle[MenuActionItemStyle.Default]
    : typeof style === `number` &&
        typeof MenuActionItemStyle[style] === `string`
      ? MenuActionItemStyle[style]
      : `style ${JSON.stringify(style)}`;

/** How many Menu Action Items an overflow menu holds across its groups: Discord's limit of eight is for them all together. */
export const menuItemCount = (menu: Record<string, unknown>): number =>
  asList(menu.groups).reduce(
    (sum, group) => sum + asList(group.components).length,
    0
  );

/** What a component holds, in a few words. */
export const summarise = (component: Record<string, unknown>): string => {
  switch (component.type) {
    case ComponentType.TextDisplay: {
      return firstLine(stringAt(component, `content`)) || `(empty)`;
    }
    case ComponentType.Container: {
      const parts = [plural(asList(component.components).length, `item`)];
      if (typeof component.accentColor === `number`) {
        try {
          parts.push(colorToHex(component.accentColor));
        } catch {
          parts.push(`bad colour`);
        }
      }
      if (component.spoiler === true) parts.push(`spoiler`);
      return parts.join(` · `);
    }
    case ComponentType.Section: {
      const first = asList(component.components).at(0);
      return first === undefined
        ? `(no text)`
        : firstLine(stringAt(first, `content`)) || `(empty)`;
    }
    case ComponentType.Separator: {
      return `${component.divider === false ? `space only` : `divider`}, ${component.spacing === 2 ? `large` : `small`}`;
    }
    case ComponentType.MediaGallery: {
      return plural(
        Array.isArray(component.items) ? component.items.length : 0,
        `picture`
      );
    }
    case ComponentType.File:
    case ComponentType.Thumbnail: {
      const media = component.type === ComponentType.File ? `file` : `media`;
      const holder = component[media];
      const url = isRecord(holder) ? stringAt(holder, `url`) : ``;
      const description = stringAt(component, `description`);
      return shorten(description || fileName(url)) || `(no file)`;
    }
    case ComponentType.ActionRow: {
      const children = asList(component.components);
      const select = children.find((child) => isSelectType(child.type));
      if (select !== undefined) return componentName(select.type);
      const menus = children.filter(
        (child) => child.type === ComponentType.OverflowMenu
      ).length;
      const buttons = plural(children.length - menus, `button`);
      return menus === 0
        ? buttons
        : `${buttons} · ${plural(menus, `overflow menu`)}`;
    }
    case ComponentType.Button: {
      const label = stringAt(component, `label`);
      const emoji = isRecord(component.emoji)
        ? stringAt(component.emoji, `name`)
        : ``;
      const text = [emoji, label].filter(Boolean).join(` `);
      return `${shorten(text) || `(no label)`} · ${buttonStyleName(component.style)}`;
    }
    case ComponentType.Label: {
      return shorten(stringAt(component, `label`)) || `(no label)`;
    }
    case ComponentType.TextInput: {
      return `${shorten(stringAt(component, `placeholder`) || stringAt(component, `label`) || stringAt(component, `customId`)) || `(no id)`} · ${component.style === 2 ? `paragraph` : `short`}`;
    }
    case ComponentType.RadioGroup:
    case ComponentType.CheckboxGroup: {
      return plural(
        Array.isArray(component.options) ? component.options.length : 0,
        `option`
      );
    }
    case ComponentType.FileUpload:
    case ComponentType.Checkbox: {
      return shorten(stringAt(component, `customId`)) || `(no id)`;
    }
    case ComponentType.ColorPicker: {
      const id = shorten(stringAt(component, `customId`)) || `(no id)`;
      if (typeof component.default !== `number`) return id;
      try {
        return `${id} · ${colorToHex(component.default)}`;
      } catch {
        return `${id} · bad colour`;
      }
    }
    case ComponentType.Collapsible: {
      return plural(asList(component.items).length, `item`);
    }
    case ComponentType.OverflowMenu: {
      return plural(menuItemCount(component), `action`);
    }
    case ComponentType.MenuActionItem: {
      const label = stringAt(component, `label`);
      const emoji = isRecord(component.emoji)
        ? stringAt(component.emoji, `name`)
        : ``;
      const text = [emoji, label].filter(Boolean).join(` `);
      return `${shorten(text) || `(no label)`} · ${menuItemStyleName(component.style)}`;
    }
    default: {
      if (isSelectType(component.type)) {
        return (
          shorten(
            stringAt(component, `placeholder`) ||
              stringAt(component, `customId`)
          ) || `(no id)`
        );
      }
      return ``;
    }
  }
};

const embedSummary = (embed: Record<string, unknown>): string =>
  shorten(
    stringAt(embed, `title`) ||
      firstLine(stringAt(embed, `description`)) ||
      (isRecord(embed.author) ? stringAt(embed.author, `name`) : ``)
  ) || `(empty)`;

const componentNode = (
  component: Record<string, unknown>,
  path: Path,
  kind: NodeKind = `component`
): TreeNode => {
  const children: TreeNode[] = [];
  if (
    component.type === ComponentType.Container ||
    component.type === ComponentType.ActionRow ||
    component.type === ComponentType.Section
  ) {
    asList(component.components).forEach((child, index) => {
      children.push(componentNode(child, [...path, `components`, index]));
    });
  }
  if (
    component.type === ComponentType.Section &&
    isRecord(component.accessory)
  ) {
    children.push(
      componentNode(component.accessory, [...path, `accessory`], `accessory`)
    );
  }
  // A Label holds one component, at `component` rather than in a list.
  if (component.type === ComponentType.Label && isRecord(component.component)) {
    children.push(componentNode(component.component, [...path, `component`]));
  }
  // A collapsible's items and an overflow menu's groups are rows of their own, with their components under them.
  if (component.type === ComponentType.Collapsible) {
    asList(component.items).forEach((item, index) => {
      const itemPath: Path = [...path, `items`, index];
      children.push({
        id: pathKey(itemPath),
        path: itemPath,
        kind: `collapsibleItem`,
        name: `Collapsible Item`,
        summary: shorten(stringAt(item, `label`)) || `(no label)`,
        children: asList(item.components).map((child, position) =>
          componentNode(child, [...itemPath, `components`, position])
        )
      });
    });
  }
  if (component.type === ComponentType.OverflowMenu) {
    asList(component.groups).forEach((group, index) => {
      const groupPath: Path = [...path, `groups`, index];
      const items = asList(group.components);
      children.push({
        id: pathKey(groupPath),
        path: groupPath,
        kind: `menuGroup`,
        name: `Menu Group`,
        summary:
          shorten(stringAt(group, `label`)) ||
          `${plural(items.length, `action`)}, no label`,
        children: items.map((child, position) =>
          componentNode(child, [...groupPath, `components`, position])
        )
      });
    });
  }
  return {
    id: pathKey(path),
    path,
    kind,
    // oxlint-disable-next-line typescript/no-unsafe-enum-assignment -- the payload is unchecked JSON; the node keeps whatever number it holds, including types the enum does not name yet.
    ...(typeof component.type === `number` ? { type: component.type } : {}),
    name:
      kind === `accessory`
        ? `${componentName(component.type)} (accessory)`
        : componentName(component.type),
    summary: summarise(component),
    children
  };
};

/** Whether the message at this index is drawn as Components V2. */
export const isV2 = (message: SceneMessage | undefined): boolean =>
  message !== undefined && isComponentsV2(message.payload);

/** The scene's modal as a tree node, with its components under it, or none. */
const modalNode = (scene: Scene): TreeNode[] => {
  const modal = scene.modal;
  if (modal === undefined || !isRecord(modal.payload)) return [];
  const path: Path = [`modal`];
  return [
    {
      id: pathKey(path),
      path,
      kind: `modal`,
      name: `Modal`,
      summary:
        shorten(
          typeof modal.payload.title === `string` ? modal.payload.title : ``
        ) || `(no title)`,
      children: asList(modal.payload.components).map((component, position) =>
        componentNode(component, [...path, `payload`, `components`, position])
      )
    }
  ];
};

/** The editor's tree: one node per message, with its embeds and components under it, then the modal open over them, if any. */
export const buildTree = (scene: Scene): TreeNode[] => [
  ...scene.messages.map((message, index): TreeNode => {
    const path: Path = [`messages`, index];
    const payload = isRecord(message.payload) ? message.payload : {};
    const v2 = isV2(message);
    const children: TreeNode[] = [];
    if (!v2 && Array.isArray(payload.embeds)) {
      payload.embeds.forEach((embed: unknown, position) => {
        if (!isRecord(embed)) return;
        const embedPath: Path = [...path, `payload`, `embeds`, position];
        children.push({
          id: pathKey(embedPath),
          path: embedPath,
          kind: `embed`,
          name: `Embed`,
          summary: embedSummary(embed),
          children: []
        });
      });
    }
    asList(payload.components).forEach((component, position) => {
      children.push(
        componentNode(component, [...path, `payload`, `components`, position])
      );
    });
    const author =
      message.author === undefined
        ? undefined
        : scene.context?.users?.[message.author]?.name;
    return {
      id: pathKey(path),
      path,
      kind: `message`,
      name:
        scene.messages.length === 1
          ? `Message`
          : `Message ${String(index + 1)}`,
      // What tells one message of a sequence from the next: who sent it, and whether it is drawn edited or ephemeral.
      summary: [
        v2 ? `Components V2` : `Classic`,
        author,
        message.edited === true ? `edited` : undefined,
        message.ephemeral === true ? `ephemeral` : undefined
      ]
        .filter(Boolean)
        .join(` · `),
      children
    };
  }),
  ...modalNode(scene)
];

/** Every node of the tree, depth first, for lookups. */
export const flatten = (nodes: readonly TreeNode[]): TreeNode[] =>
  nodes.flatMap((node) => [node, ...flatten(node.children)]);

/** The deepest node at or above a path: the node a finding at that path belongs to. */
export const nodeFor = (
  nodes: readonly TreeNode[],
  path: readonly PathSegment[]
): TreeNode | undefined => {
  let found: TreeNode | undefined;
  for (const node of flatten(nodes)) {
    if (
      node.path.length <= path.length &&
      node.path.every((segment, index) => path[index] === segment) &&
      (found === undefined || node.path.length > found.path.length)
    ) {
      found = node;
    }
  }
  return found;
};

const v2OnlyReason = `Only a Components V2 message can hold this. Switch the message to Components V2 first, in the message's form.`;

/** The children a list accepts, each with why it cannot take one now, if it cannot. */
const slotsFor = (
  owner: Record<string, unknown>,
  list: Path,
  kind: `v2Message` | `classicMessage` | `modal` | `component`,
  inModal = false,
  /** Whether the list is in a Components V2 message, the only kind that can hold an overflow menu. */
  inV2 = true
): ChildSlot[] => {
  if (kind === `v2Message`) {
    return supportedComponents.message.map((type) => ({ type, list }));
  }
  if (kind === `modal`) {
    const full = asList(owner.components).length >= maxModalComponents;
    return supportedComponents.modal.map((type) =>
      full
        ? {
            type,
            list,
            unavailable: `A modal holds at most ${String(maxModalComponents)} components at its top level.`
          }
        : type === ComponentType.ActionRow
          ? {
              type,
              list,
              unavailable: `An action row in a modal is the older way to hold a text input, which Discord calls deprecated. Add a Label instead.`
            }
          : { type, list }
    );
  }
  if (inModal && owner.type === ComponentType.ActionRow) {
    const full = asList(owner.components).length > 0;
    return supportedComponents.modalActionRow.map((type) =>
      full
        ? {
            type,
            list,
            unavailable: `An action row in a modal holds one text input.`
          }
        : { type, list }
    );
  }
  if (kind === `classicMessage`) {
    const rows = asList(owner.components).length;
    // A classic message keeps only action rows; anything else would make it V2.
    return supportedComponents.message.map((type) =>
      type === ComponentType.ActionRow
        ? rows >= maxClassicActionRows
          ? {
              type,
              list,
              unavailable: `A classic message holds at most ${String(maxClassicActionRows)} action rows.`
            }
          : { type, list }
        : { type, list, unavailable: v2OnlyReason }
    );
  }
  switch (owner.type) {
    case ComponentType.Container: {
      return supportedComponents.container.map((type) => ({ type, list }));
    }
    case ComponentType.Section: {
      const full = asList(owner.components).length >= maxSectionComponents;
      return supportedComponents.section.map((type) =>
        full
          ? {
              type,
              list,
              unavailable: `A section holds at most ${String(maxSectionComponents)} text displays.`
            }
          : { type, list }
      );
    }
    case ComponentType.ActionRow: {
      const children = asList(owner.components);
      const hasSelect = children.some((child) => isSelectType(child.type));
      return supportedComponents.actionRow.map((type) => {
        if (hasSelect) {
          return {
            type,
            list,
            unavailable: `This row holds a select menu, which takes a row to itself.`
          };
        }
        if (isSelectType(type) && children.length > 0) {
          return {
            type,
            list,
            unavailable: `A select menu takes a row to itself, and this row has buttons. Add a new action row for it.`
          };
        }
        if (children.length >= maxActionRowButtons) {
          return {
            type,
            list,
            unavailable: `An action row holds at most ${String(maxActionRowButtons)} buttons and overflow menus together.`
          };
        }
        if (type === ComponentType.OverflowMenu && !inV2) {
          return { type, list, unavailable: v2OnlyReason };
        }
        return { type, list };
      });
    }
    default: {
      return [];
    }
  }
};

/** What can be added inside a node: a message's components (and embeds, for a classic one), a container's, a section's text, an action row's buttons, overflow menus and selects, a collapsible's items and their components, or an overflow menu's groups and their actions. Empty for anything that holds no children. */
export const childSlots = (
  scene: Scene,
  path: readonly PathSegment[]
): ChildSlot[] => {
  const node = valueAt(scene, path);
  if (!isRecord(node)) return [];
  if (path.length === 1 && path[0] === `modal`) {
    const payload = isRecord(node.payload) ? node.payload : {};
    return slotsFor(payload, [...path, `payload`, `components`], `modal`);
  }
  if (path[0] === `modal`) {
    return slotsFor(node, [...path, `components`], `component`, true);
  }
  if (path.length === 2 && path[0] === `messages`) {
    const payload = isRecord(node.payload) ? node.payload : {};
    const list: Path = [...path, `payload`, `components`];
    if (isComponentsV2(payload)) return slotsFor(payload, list, `v2Message`);
    const embeds = Array.isArray(payload.embeds) ? payload.embeds.length : 0;
    return [
      ...slotsFor(payload, list, `classicMessage`),
      {
        type: `embed`,
        list: [...path, `payload`, `embeds`],
        ...(embeds >= maxEmbeds
          ? {
              unavailable: `A message holds at most ${String(maxEmbeds)} embeds.`
            }
          : {})
      }
    ];
  }
  if (node.type === ComponentType.Collapsible) {
    const items = asList(node.items).length;
    return [
      {
        type: `collapsibleItem`,
        list: [...path, `items`],
        ...(items >= maxCollapsibleItems
          ? {
              unavailable: `A collapsible holds at most ${String(maxCollapsibleItems)} items.`
            }
          : {})
      }
    ];
  }
  if (node.type === ComponentType.OverflowMenu) {
    const groups = asList(node.groups).length;
    const unavailable =
      groups >= maxOverflowMenuGroups
        ? `An overflow menu holds at most ${String(maxOverflowMenuGroups)} groups.`
        : menuItemCount(node) >= maxOverflowMenuItems
          ? `An overflow menu holds at most ${String(maxOverflowMenuItems)} actions across its groups, and a new group needs one of its own.`
          : undefined;
    return [
      {
        type: `menuGroup`,
        list: [...path, `groups`],
        ...(unavailable === undefined ? {} : { unavailable })
      }
    ];
  }
  // An item of a collapsible, or a group of an overflow menu: what its owner, two steps up, allows in it.
  const owner = path.length > 2 ? valueAt(scene, path.slice(0, -2)) : undefined;
  if (isRecord(owner) && typeof path.at(-1) === `number`) {
    const list: Path = [...path, `components`];
    if (path.at(-2) === `items` && owner.type === ComponentType.Collapsible) {
      return supportedComponents.collapsible.map((type) => ({ type, list }));
    }
    if (path.at(-2) === `groups` && owner.type === ComponentType.OverflowMenu) {
      const full = menuItemCount(owner) >= maxOverflowMenuItems;
      return supportedComponents.overflowMenu.map((type) =>
        full
          ? {
              type,
              list,
              unavailable: `An overflow menu holds at most ${String(maxOverflowMenuItems)} actions across its groups.`
            }
          : { type, list }
      );
    }
  }
  if (path.at(-1) === `accessory` || path.at(-2) === `embeds`) return [];
  const message =
    path[0] === `messages` ? scene.messages.at(Number(path[1])) : undefined;
  return slotsFor(
    node,
    [...path, `components`],
    `component`,
    false,
    isV2(message)
  );
};

/** What can be added beside a node, after it in the same list. Empty for a message, an accessory, or anything at the root. */
export const siblingSlots = (
  scene: Scene,
  path: readonly PathSegment[]
): ChildSlot[] => {
  if (typeof path.at(-1) !== `number` || path.length <= 2) return [];
  const list = path.slice(0, -1);
  const ownerPath = list.slice(0, -1);
  // An embed's siblings are the message's embeds.
  if (list.at(-1) === `embeds`) {
    return childSlots(scene, ownerPath.slice(0, -1)).filter(
      (slot) => slot.type === `embed`
    );
  }
  // A message's top-level components: the owner is the payload, so ask the message.
  if (ownerPath.at(-1) === `payload`) {
    return childSlots(scene, ownerPath.slice(0, -1)).filter(
      (slot) => slot.type !== `embed`
    );
  }
  return childSlots(scene, ownerPath);
};

/** A child type's name, for menus: "Text Display", "Embed", "Collapsible Item". */
export const childTypeName = (type: ChildType): string =>
  type === `embed`
    ? `Embed`
    : type === `collapsibleItem`
      ? `Collapsible Item`
      : type === `menuGroup`
        ? `Menu Group`
        : componentName(type);
