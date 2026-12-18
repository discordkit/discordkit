import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  type KeyboardEvent,
  type RefObject
} from "react";
import { ComponentType } from "@discordkit/client/components/types/ComponentType";
import type { OverflowMenu } from "@discordkit/client/components/types/OverflowMenu";
import type { StringSelect } from "@discordkit/client/components/types/StringSelect";
import { isObject } from "@discordkit/core/utils/isObject";
import { findOpenSelect, nestingKeys } from "../components.js";
import { sceneSelector } from "./SceneContext.js";

/** What names a select or menu that can be drawn open: a String Select's `customId`, an Overflow Menu's `id`, or, for an overflow menu without an `id` opened while playing, the menu object itself. */
export type OpenKey = string | number | object;

/** What in a message the scene draws open (a String Select's `customId`, or an Overflow Menu's `id`), and the CSS anchor name its list or menu is positioned against. */
export interface OpenSelect {
  target: OpenKey;
  anchorName: string;
}

export const OpenSelectContext = createContext<OpenSelect | null>(null);

/** The open target of the enclosing message, if it has one. A collapsible item holding it is drawn expanded, so it can be seen. */
export const useOpenSelect = (): OpenSelect | null =>
  useContext(OpenSelectContext);

/** The anchor name a closed control should carry when it is the one drawn open, named by its `customId` (a string select) or its `id` (an overflow menu); otherwise `undefined`. */
export const useOpenSelectAnchor = (
  key: OpenKey | undefined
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

/** Whether `node` is one of `components`, or nested anywhere under one, by identity. */
const containsComponent = (components: unknown, node: object): boolean => {
  const list: unknown[] = Array.isArray(components) ? components : [components];
  return list.some(
    (item) =>
      item === node ||
      (isObject(item) &&
        nestingKeys.some((key) => containsComponent(item[key], node)))
  );
};

/** Whether `components` hold the select or menu that `key` names, so that a collapsible item holding it is drawn expanded. */
export const holdsOpenTarget = (components: unknown, key: OpenKey): boolean =>
  typeof key === `object`
    ? containsComponent(components, key)
    : !(`problem` in findOpenSelect(components, key));

/** What a key chosen while playing opens in a message's `components`, or undefined when it no longer names a String Select or Overflow Menu there. */
export const playedOpenTarget = (
  components: unknown,
  key: OpenKey,
  index: number
): OpenTarget | undefined => {
  if (typeof key === `object`) {
    return isObject(key) &&
      isOverflowMenu(key) &&
      containsComponent(components, key)
      ? { menu: key }
      : undefined;
  }
  const target = openSelectTarget(components, key, index);
  return target instanceof Error ? undefined : target;
};

/** The key a select or menu is opened by while playing: a string select's `customId`, an overflow menu's `id`, or the menu itself when it has no `id`. */
export const openKeyOf = (component: StringSelect | OverflowMenu): OpenKey =>
  component.type === ComponentType.StringSelect
    ? component.customId
    : (component.id ?? component);

/** The values of a string select's options marked `default`: what it shows as chosen before anything is played. */
export const defaultValues = (select: StringSelect): string[] =>
  select.options
    .filter((option) => option.default === true)
    .map((option) => option.value);

/** A string select with `chosen` drawn as its chosen options, as `default` marks them. */
export const withChosen = (
  select: StringSelect,
  chosen: readonly string[]
): StringSelect => ({
  ...select,
  options: select.options.map((option) => ({
    ...option,
    default: chosen.includes(option.value)
  }))
});

/** What a string select holds after `value` is chosen from `current`: that one value for a single choice; for several, the value added or taken away, never more than `maxValues`. */
export const nextChosen = (
  select: StringSelect,
  current: readonly string[],
  value: string
): string[] => {
  if ((select.maxValues ?? 1) <= 1) return [value];
  if (current.includes(value)) return current.filter((item) => item !== value);
  return current.length < (select.maxValues ?? 1)
    ? [...current, value]
    : [...current];
};

/** The anchor name of a modal's open string select. A modal has one open at a time, and its list is positioned inside the modal's dialog, so the name cannot reach a select anywhere else. */
export const modalOpenSelectAnchor = `--dkp-open-select-modal`;

/**
 * What a message or a modal gives its selects and menus while a play provider holds it: which one is open and how to open and close them, and what a string select has had chosen. Null without a provider.
 */
export interface OpenSelectControls {
  /** Whether the provider is playing. Off, the state below is still drawn, but nothing changes it. */
  interactive: boolean;
  /** The `id` of the open list or menu, which the control that opened it names in `aria-controls`. Unique in the React root, so frames in one document never share one. */
  popoutId: string;
  /** Whether what is open was opened by playing, rather than by the scene, so focus moves into it. */
  playedOpen: boolean;
  /** Opens the select or menu `key` names, or closes it when it is the one open. */
  toggle: (key: OpenKey) => void;
  close: () => void;
  /** What a string select shows as chosen, when that comes from playing; undefined to draw the options its payload marks `default`. */
  chosen: (select: StringSelect) => readonly string[] | undefined;
  /** Chooses one of a string select's options: the one value for a single choice, or the value added or taken away for several. The list closes itself after a single choice. */
  choose: (select: StringSelect, value: string) => void;
}

export const OpenSelectControlsContext =
  createContext<OpenSelectControls | null>(null);

export const useOpenSelectControls = (): OpenSelectControls | null =>
  useContext(OpenSelectControlsContext);

/** Options and menu items, which the arrow keys move between. */
const itemSelector = `[role="option"], [role="menuitem"]`;

/** The control that opened the popout with this id, found by its `aria-controls` in the same scene. */
const findTrigger = (popout: Element, popoutId: string): HTMLElement | null => {
  const scene = popout.closest(sceneSelector);
  const triggers =
    scene === null ? [] : scene.querySelectorAll(`[aria-controls]`);
  for (const element of triggers) {
    if (
      element.getAttribute(`aria-controls`) === popoutId &&
      element instanceof HTMLElement
    ) {
      return element;
    }
  }
  return null;
};

/** The down and up arrows move focus to the next and the previous item; from outside the items, down goes to the first and up to the last. */
const moveBetweenItems = (event: KeyboardEvent<HTMLDivElement>): void => {
  if (event.key !== `ArrowDown` && event.key !== `ArrowUp`) return;
  event.preventDefault();
  const items = [...event.currentTarget.querySelectorAll(itemSelector)];
  const step = event.key === `ArrowDown` ? 1 : -1;
  const active = document.activeElement;
  const at = active === null ? -1 : items.indexOf(active);
  const from = at === -1 ? (step === 1 ? -1 : 0) : at;
  const next = items[(from + step + items.length) % items.length];
  if (next instanceof HTMLElement) next.focus();
};

export interface PopoutPlay {
  /** Whether the list or menu takes the pointer and the keyboard now. */
  interactive: boolean;
  /** Spread on the list's or menu's element while interactive; empty otherwise, so its markup is unchanged. */
  props: {
    id?: string;
    onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  };
  /** Closes it, and with `returnFocus` moves focus back to the control that opened it. */
  close: (returnFocus: boolean) => void;
}

/**
 * What an open string select's list or overflow menu, whose element is `ref`, does while playing, as Discord's do: it closes on Escape and on a pointer press anywhere else in its scene (but not on the control that opened it, whose own click closes it), focus moves into it when it was opened by playing, and the arrow keys move between its items. A press in another scene is not "outside": each frame plays on its own.
 */
export const usePopoutPlay = (
  ref: RefObject<HTMLDivElement | null>
): PopoutPlay => {
  const controls = useOpenSelectControls();
  const interactive = controls?.interactive === true;
  const popoutId = controls?.popoutId;
  const closeOpen = controls?.close;
  const close = useCallback(
    (returnFocus: boolean): void => {
      const popout = ref.current;
      const trigger =
        popout === null || popoutId === undefined
          ? null
          : findTrigger(popout, popoutId);
      closeOpen?.();
      if (returnFocus) trigger?.focus();
    },
    [ref, popoutId, closeOpen]
  );
  const onScenePointerDown = useEffectEvent((event: Event): void => {
    const popout = ref.current;
    const { target } = event;
    if (popout === null || !(target instanceof Element)) return;
    if (popout.contains(target)) return;
    const trigger = target.closest(`[aria-controls]`);
    if (trigger?.getAttribute(`aria-controls`) === popoutId) return;
    close(false);
  });
  const onSceneKeyDown = useEffectEvent((event: Event): void => {
    if (event instanceof globalThis.KeyboardEvent && event.key === `Escape`) {
      event.preventDefault();
      close(true);
    }
  });
  useEffect(() => {
    const scene = ref.current?.closest(sceneSelector) ?? null;
    if (!interactive || scene === null) return undefined;
    scene.addEventListener(`pointerdown`, onScenePointerDown);
    scene.addEventListener(`keydown`, onSceneKeyDown);
    return (): void => {
      scene.removeEventListener(`pointerdown`, onScenePointerDown);
      scene.removeEventListener(`keydown`, onSceneKeyDown);
    };
  }, [ref, interactive]);
  const playedOpen = controls?.playedOpen === true;
  // Focus goes to the chosen item, or the first, when it opens by playing: not when the scene draws it open, which would take focus from wherever it is in the page.
  const focusInto = useEffectEvent((): void => {
    if (!interactive || !playedOpen) return;
    const items = [...(ref.current?.querySelectorAll(itemSelector) ?? [])];
    const first =
      items.find((item) => item.getAttribute(`aria-selected`) === `true`) ??
      items.at(0);
    if (first instanceof HTMLElement) first.focus();
  });
  // Once, when it opens: choosing in a list of several keeps focus where it is.
  useEffect(() => {
    focusInto();
  }, []);
  const props = useMemo(
    () =>
      interactive && popoutId !== undefined
        ? { id: popoutId, onKeyDown: moveBetweenItems }
        : {},
    [interactive, popoutId]
  );
  return { interactive, props, close };
};
