import { createContext, useContext } from "react";
import { ComponentType } from "@discordkit/client/components/types/ComponentType";
import type { OverflowMenu } from "@discordkit/client/components/types/OverflowMenu";
import type { StringSelect } from "@discordkit/client/components/types/StringSelect";
import { findOpenSelect } from "../components.js";

/** What in a message the scene draws open (a String Select's `customId`, or an Overflow Menu's `id`), and the CSS anchor name its list or menu is positioned against. */
export interface OpenSelect {
  target: string | number;
  anchorName: string;
}

export const OpenSelectContext = createContext<OpenSelect | null>(null);

/** The open target of the enclosing message, if it has one. A collapsible item holding it is drawn expanded, so it can be seen. */
export const useOpenSelect = (): OpenSelect | null =>
  useContext(OpenSelectContext);

/** The anchor name a closed control should carry when it is the one drawn open, named by its `customId` (a string select) or its `id` (an overflow menu); otherwise `undefined`. */
export const useOpenSelectAnchor = (
  key: string | number | undefined
): string | undefined => {
  const open = useContext(OpenSelectContext);
  return key !== undefined && open?.target === key
    ? open.anchorName
    : undefined;
};

/** The anchor name of the open select or menu in the message at `index`, unique in the scene. */
export const openSelectAnchor = (index: number): string =>
  `--dkp-open-select-${String(index)}`;

/** What a message's `openSelect` draws open: a String Select's list, or an Overflow Menu's menu. */
export type OpenTarget = { select: StringSelect } | { menu: OverflowMenu };

/** Whether a component found by `customId` is a string select. Its fields are taken on trust, as every component's are once its type is known. */
const isStringSelect = (
  component: Record<string, unknown>
): component is Record<string, unknown> & StringSelect =>
  component.type === ComponentType.StringSelect;

/** Whether a component found by `id` is an overflow menu, taken on trust likewise. */
const isOverflowMenu = (
  component: Record<string, unknown>
): component is Record<string, unknown> & OverflowMenu =>
  component.type === ComponentType.OverflowMenu;

/**
 * The String Select or Overflow Menu a message's `openSelect` names, or an error saying why it cannot be drawn open: nothing has that `customId` or `id`, or what does is not a String Select (for a `customId`) or an Overflow Menu (for an `id`).
 */
export const openSelectTarget = (
  components: unknown,
  target: string | number,
  index: number
): OpenTarget | Error => {
  const found = findOpenSelect(components, target);
  if (`select` in found && isStringSelect(found.select)) {
    return { select: found.select };
  }
  if (`menu` in found && isOverflowMenu(found.menu)) {
    return { menu: found.menu };
  }
  const start = `@discordkit/preview cannot draw message ${String(index + 1)}'s select open:`;
  if (typeof target === `number`) {
    return new Error(
      `problem` in found && found.problem === `notOverflowMenu`
        ? `${start} its \`openSelect\` is ${String(target)}, and the component with that \`id\` is not an Overflow Menu. A number in \`openSelect\` names an Overflow Menu by its \`id\`; a String Select is named by its \`customId\`, as a string. Point \`openSelect\` at one of those, or leave it out.`
        : `${start} its \`openSelect\` is ${String(target)}, but no component in the message has that \`id\`. A number in \`openSelect\` names the Overflow Menu to draw with its menu open, by its \`id\`. Give the overflow menu that \`id\`, or leave \`openSelect\` out to draw every menu closed.`
    );
  }
  return new Error(
    `problem` in found && found.problem === `missing`
      ? `${start} its \`openSelect\` is ${JSON.stringify(target)}, but no component in the message has that \`customId\`. \`openSelect\` names the String Select to draw with its options listed. Set it to the \`customId\` of a String Select in the message, or leave it out to draw every select closed.`
      : `${start} its \`openSelect\` names ${JSON.stringify(target)}, which is not a String Select. Only a String Select's options are in the payload; a user, role, mentionable or channel select lists what the client fetches from the server, so the preview has nothing true to show. Point \`openSelect\` at a String Select (or at an Overflow Menu, by its \`id\` as a number), or leave it out.`
  );
};
