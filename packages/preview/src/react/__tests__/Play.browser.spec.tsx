import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { ButtonStyle } from "@discordkit/client/components/types/ButtonStyle";
import { ComponentType } from "@discordkit/client/components/types/ComponentType";
import type { ActionRow } from "@discordkit/client/components/types/ActionRow";
import type { Collapsible } from "@discordkit/client/components/types/Collapsible";
import { MenuActionItemStyle } from "@discordkit/client/components/types/MenuActionItemStyle";
import type { OverflowMenu } from "@discordkit/client/components/types/OverflowMenu";
import type { SelectOption } from "@discordkit/client/components/types/SelectOption";
import type { StringSelect } from "@discordkit/client/components/types/StringSelect";
import type { TextDisplay } from "@discordkit/client/components/types/TextDisplay";
import { TextInputStyle } from "@discordkit/client/components/types/TextInputStyle";
import { MessageFlag } from "@discordkit/client/messages/types/MessageFlag";
import type { MessageComponent } from "@discordkit/client/messages/types/MessageComponent";
import type { ModalValue } from "../../scene.js";
import { PlayProvider } from "../Play.js";
import { Scene, sceneSelector, type SceneProps } from "../Scene.js";
import checkboxFieldStyles from "../CheckboxField.module.css";
import checkboxMarkStyles from "../CheckboxMark.module.css";
import collapsibleStyles from "../Collapsible.module.css";
import controlStyles from "../SelectControl.module.css";
import menuStyles from "../MenuPopout.module.css";
import popoutStyles from "../SelectPopout.module.css";
import textInputStyles from "../TextInput.module.css";
import { byClass, find, findCheckbox, mountScene } from "./mount.js";

/**
 * Studio shows each viewport as a frame that can be played: pressed, typed into and opened as Discord would let a person do, so an author can feel a card and not only look at it. Everything played must reach only states the scene can already draw, must stay in the frame it happened in, and must never leak into a scene drawn without a play provider, which is what the command line screenshots.
 */

const offline = (): null => null;

interface Frames {
  /** The scene root of frame `index`. */
  frame: (index?: number) => HTMLElement;
  /** Draws the frames again with a changed scene, `playing`, or a new provider `key` (a reset). */
  render: (
    next: Partial<{ scene: SceneProps; playing: boolean; reset: number }>
  ) => void;
}

/** Mounts `count` frames of the same scene, each its own `PlayProvider`, one under another with room between them for an open list. */
const mountFrames = (
  scene: SceneProps,
  { count = 1, playing = true }: { count?: number; playing?: boolean } = {}
): Frames => {
  const host = document.createElement(`div`);
  host.style.display = `flex`;
  host.style.flexDirection = `column`;
  host.style.gap = `400px`;
  document.body.append(host);
  const root = createRoot(host);
  onTestFinished(() => {
    root.unmount();
    host.remove();
  });
  let state = { scene, playing, reset: 0 };
  const render: Frames[`render`] = (next) => {
    state = { ...state, ...next };
    flushSync(() => {
      root.render(
        Array.from({ length: count }, (_, index) => (
          <div key={index}>
            <PlayProvider key={state.reset} playing={state.playing}>
              <Scene assetUrl={offline} {...state.scene} />
            </PlayProvider>
          </div>
        ))
      );
    });
  };
  render({});
  return {
    frame: (index = 0) => {
      const element = host.querySelectorAll(sceneSelector)[index];
      if (!(element instanceof HTMLElement)) {
        throw new TypeError(`There is no frame ${String(index)}.`);
      }
      return element;
    },
    render
  };
};

const v2 = MessageFlag.IS_COMPONENTS_V2;

/** One Components V2 message holding `components`. */
const message = (
  components: MessageComponent,
  extra: Partial<SceneProps[`messages`][number]> = {}
): SceneProps => ({
  messages: [{ payload: { flags: v2, components }, ...extra }]
});

const text = (content: string): TextDisplay => ({
  type: ComponentType.TextDisplay,
  content
});

const collapsible = (expanded?: boolean): Collapsible => ({
  type: ComponentType.Collapsible,
  items: [
    {
      label: `Fixes`,
      ...(expanded === undefined ? {} : { expanded }),
      components: [text(`Cows can't stack anymore`)]
    }
  ]
});

const options = (labels: string[], chosen: string[] = []): SelectOption[] =>
  labels.map((label) => ({
    label,
    value: label.toLowerCase(),
    ...(chosen.includes(label) ? { default: true } : {})
  }));

const select = (overrides: Partial<StringSelect> = {}): StringSelect => ({
  type: ComponentType.StringSelect,
  customId: `level`,
  options: options([`N5`, `N4`, `N3`]),
  ...overrides
});

/** An action row: its buttons and overflow menus, or its one select. */
const row = (components: ActionRow[`components`]): ActionRow => ({
  type: ComponentType.ActionRow,
  components
});

const menu = (id?: number): OverflowMenu => ({
  type: ComponentType.OverflowMenu,
  ...(id === undefined ? {} : { id }),
  groups: [
    {
      label: `Moderation`,
      components: [
        {
          type: ComponentType.MenuActionItem,
          customId: `kick`,
          label: `Kick`
        },
        {
          type: ComponentType.MenuActionItem,
          customId: `ban`,
          label: `Ban`,
          style: MenuActionItemStyle.Danger,
          disabled: true
        },
        {
          type: ComponentType.MenuActionItem,
          label: `View History`,
          style: MenuActionItemStyle.Link,
          url: `https://discord.com/developers/docs`
        }
      ]
    }
  ]
});

const trigger = (frame: HTMLElement): HTMLElement =>
  find(frame, byClass(collapsibleStyles.trigger));

const isExpanded = (frame: HTMLElement): boolean =>
  frame.querySelector(byClass(collapsibleStyles.panelContent)) !== null;

const control = (frame: HTMLElement): HTMLElement =>
  find(frame, byClass(controlStyles.select));

const listbox = (frame: HTMLElement): HTMLElement | null =>
  frame.querySelector(byClass(popoutStyles.popout));

const menuPopout = (frame: HTMLElement): HTMLElement | null =>
  frame.querySelector(byClass(menuStyles.menu));

/** The labels a closed select shows as chosen. */
const shown = (frame: HTMLElement): string[] =>
  [
    ...frame.querySelectorAll(
      [controlStyles.singleValueLabel, controlStyles.tagLabel]
        .map(byClass)
        .join(`, `)
    )
  ].map((label) => label.textContent);

const optionNamed = (frame: HTMLElement, name: string): HTMLElement => {
  const option = [...frame.querySelectorAll(`[role="option"]`)].find(
    (element) => element.textContent === name
  );
  if (!(option instanceof HTMLElement)) {
    throw new TypeError(`No option ${name}.`);
  }
  return option;
};

const menuItemNamed = (frame: HTMLElement, name: string): HTMLElement => {
  const item = [...frame.querySelectorAll(`[role="menuitem"]`)].find(
    (element) => element.textContent === name
  );
  if (!(item instanceof HTMLElement)) throw new TypeError(`No item ${name}.`);
  return item;
};

/** Somewhere in the frame that is neither a control nor its list: the first text display. */
const elsewhere = (frame: HTMLElement): HTMLElement =>
  find(frame, `[class*="textDisplay"]`);

/** A message with a select that takes up to two of `labels`. */
const several = (labels: string[]): SceneProps =>
  message([
    text(`Pick`),
    row([select({ maxValues: 2, options: options(labels) })])
  ]);

/** An overflow menu's closed button. */
const menuButton = (frame: HTMLElement): HTMLElement =>
  find(frame, `button[aria-label="More actions"]`);

/** Each spoiler's hidden checkbox, in order. */
const toggles = (frame: HTMLElement): HTMLInputElement[] => [
  ...frame.querySelectorAll<HTMLInputElement>(`input[type=checkbox]`)
];

describe(`without a play provider`, () => {
  it(`draws a collapsible that a click does not open, so a screenshot is the scene and nothing else`, async () => {
    const root = mountScene(message([text(`Changelog`), collapsible()]));
    expect(trigger(root).getAttribute(`role`)).toBeNull();
    await userEvent.click(trigger(root));
    expect(isExpanded(root)).toBe(false);
  });
});

describe(`a collapsible item`, () => {
  it(`opens and closes when its label is clicked, as Discord's does`, async () => {
    const { frame } = mountFrames(message([text(`Changelog`), collapsible()]));
    expect(trigger(frame()).getAttribute(`aria-expanded`)).toBe(`false`);
    await userEvent.click(trigger(frame()));
    expect(isExpanded(frame())).toBe(true);
    expect(trigger(frame()).getAttribute(`aria-expanded`)).toBe(`true`);
    await userEvent.click(trigger(frame()));
    expect(isExpanded(frame())).toBe(false);
  });

  it(`is reached by Tab and toggled by Enter and Space, so a keyboard can play it`, async () => {
    const { frame } = mountFrames(message([text(`Changelog`), collapsible()]));
    await userEvent.tab();
    expect(document.activeElement).toBe(trigger(frame()));
    await userEvent.keyboard(`{Enter}`);
    expect(isExpanded(frame())).toBe(true);
    await userEvent.keyboard(` `);
    expect(isExpanded(frame())).toBe(false);
  });

  it(`starts as the scene draws it: open by \`expanded\` or by \`expandCollapsibles\``, async () => {
    const byItem = mountFrames(message([text(`a`), collapsible(true)]));
    expect(isExpanded(byItem.frame())).toBe(true);
    const byScene = mountFrames({
      ...message([text(`a`), collapsible()]),
      expandCollapsibles: true
    });
    expect(isExpanded(byScene.frame())).toBe(true);
    // And it can still be closed from there.
    await userEvent.click(trigger(byScene.frame()));
    expect(isExpanded(byScene.frame())).toBe(false);
  });
});

describe(`an overflow menu`, () => {
  const scene = message([text(`Choose an action.`), row([menu(1)])]);
  it(`opens from its button and closes when an action is chosen`, async () => {
    const { frame } = mountFrames(scene);
    expect(menuButton(frame()).getAttribute(`aria-expanded`)).toBe(`false`);
    await userEvent.click(menuButton(frame()));
    expect(menuPopout(frame())?.getAttribute(`role`)).toBe(`menu`);
    expect(menuButton(frame()).getAttribute(`aria-expanded`)).toBe(`true`);
    await userEvent.click(menuItemNamed(frame(), `Kick`));
    expect(menuPopout(frame())).toBeNull();
  });

  it(`does nothing for a disabled action, which Discord does not let anyone choose`, async () => {
    const { frame } = mountFrames(scene);
    await userEvent.click(menuButton(frame()));
    // Forced: the browser driver will not press what says it is disabled, and the point is that pressing it does nothing.
    await userEvent.click(menuItemNamed(frame(), `Ban`), { force: true });
    expect(menuPopout(frame())).not.toBeNull();
  });

  it(`closes on a link action without leaving the page`, async () => {
    const { frame } = mountFrames(scene);
    const before = location.href;
    await userEvent.click(menuButton(frame()));
    await userEvent.click(menuItemNamed(frame(), `View History`));
    expect(menuPopout(frame())).toBeNull();
    expect(location.href).toBe(before);
  });

  it(`closes on Escape, giving focus back to its button`, async () => {
    const { frame } = mountFrames(scene);
    await userEvent.click(menuButton(frame()));
    await userEvent.keyboard(`{Escape}`);
    expect(menuPopout(frame())).toBeNull();
    expect(document.activeElement).toBe(menuButton(frame()));
  });

  it(`closes on a press anywhere else in its frame`, async () => {
    const { frame } = mountFrames(scene);
    await userEvent.click(menuButton(frame()));
    await userEvent.click(elsewhere(frame()));
    expect(menuPopout(frame())).toBeNull();
  });

  it(`opens even without an \`id\`, which Discord fills in itself`, async () => {
    const { frame } = mountFrames(message([text(`a`), row([menu()])]));
    await userEvent.click(menuButton(frame()));
    expect(menuPopout(frame())).not.toBeNull();
  });

  it(`moves focus into the menu and between actions by keyboard`, async () => {
    const { frame } = mountFrames(scene);
    menuButton(frame()).focus();
    await userEvent.keyboard(`{Enter}`);
    expect(document.activeElement).toBe(menuItemNamed(frame(), `Kick`));
    await userEvent.keyboard(`{ArrowDown}`);
    expect(document.activeElement).toBe(menuItemNamed(frame(), `Ban`));
    await userEvent.keyboard(`{ArrowUp}{Enter}`);
    expect(menuPopout(frame())).toBeNull();
  });
});

describe(`a string select`, () => {
  it(`opens from its control and shows the option chosen in place of the placeholder`, async () => {
    const { frame } = mountFrames(message([text(`Pick`), row([select()])]));
    expect(control(frame()).getAttribute(`role`)).toBe(`combobox`);
    await userEvent.click(control(frame()));
    expect(listbox(frame())?.getAttribute(`role`)).toBe(`listbox`);
    expect(control(frame()).getAttribute(`aria-expanded`)).toBe(`true`);
    await userEvent.click(optionNamed(frame(), `N4`));
    expect(listbox(frame())).toBeNull();
    expect(shown(frame())).toEqual([`N4`]);
    // Chosen is drawn as a `default` option is: selected in the list when it opens again.
    await userEvent.click(control(frame()));
    expect(optionNamed(frame(), `N4`).getAttribute(`aria-selected`)).toBe(
      `true`
    );
  });

  it(`toggles options in a select of several and stays open, never past \`maxValues\``, async () => {
    const { frame } = mountFrames(
      message([text(`Pick`), row([select({ maxValues: 2 })])])
    );
    await userEvent.click(control(frame()));
    await userEvent.click(optionNamed(frame(), `N5`));
    await userEvent.click(optionNamed(frame(), `N3`));
    expect(listbox(frame())).not.toBeNull();
    expect(shown(frame())).toEqual([`N5`, `N3`]);
    await userEvent.click(optionNamed(frame(), `N4`));
    expect(shown(frame())).toEqual([`N5`, `N3`]);
    await userEvent.click(optionNamed(frame(), `N5`));
    expect(shown(frame())).toEqual([`N3`]);
  });

  it(`does not open when disabled`, async () => {
    const { frame } = mountFrames(
      message([text(`Pick`), row([select({ disabled: true })])])
    );
    expect(control(frame()).getAttribute(`aria-disabled`)).toBe(`true`);
    // Forced, as for a disabled menu action.
    await userEvent.click(control(frame()), { force: true });
    expect(listbox(frame())).toBeNull();
  });

  it(`closes on Escape and on a press elsewhere, choosing nothing`, async () => {
    const { frame } = mountFrames(message([text(`Pick`), row([select()])]));
    await userEvent.click(control(frame()));
    await userEvent.keyboard(`{Escape}`);
    expect(listbox(frame())).toBeNull();
    expect(document.activeElement).toBe(control(frame()));
    await userEvent.click(control(frame()));
    await userEvent.click(elsewhere(frame()));
    expect(listbox(frame())).toBeNull();
    expect(shown(frame())).toEqual([]);
  });

  it(`is played by keyboard alone: Tab, Enter to open, arrows, Enter to choose`, async () => {
    const { frame } = mountFrames(message([text(`Pick`), row([select()])]));
    await userEvent.tab();
    expect(document.activeElement).toBe(control(frame()));
    await userEvent.keyboard(`{Enter}`);
    expect(document.activeElement).toBe(optionNamed(frame(), `N5`));
    await userEvent.keyboard(`{ArrowDown}{ArrowDown}{Enter}`);
    expect(shown(frame())).toEqual([`N3`]);
    expect(document.activeElement).toBe(control(frame()));
  });

  it(`starts open when the scene's \`openSelect\` names it, in every frame, without taking focus`, () => {
    const { frame } = mountFrames(
      message([text(`Pick`), row([select()])], { openSelect: `level` }),
      { count: 2 }
    );
    expect(listbox(frame(0))).not.toBeNull();
    expect(listbox(frame(1))).not.toBeNull();
    expect(document.activeElement).toBe(document.body);
  });
});

describe(`a spoiler`, () => {
  const scene = message([text(`||first|| and ||second||`)]);

  it(`is revealed by a click, only that one, and stays revealed`, async () => {
    const { frame } = mountFrames(scene);
    const spoilers = frame().querySelectorAll(`label`);
    await userEvent.click(spoilers[0]);
    expect(toggles(frame()).map((toggle) => toggle.checked)).toEqual([
      true,
      false
    ]);
    await userEvent.click(spoilers[0]);
    expect(toggles(frame())[0].checked).toBe(true);
  });

  it(`is revealed by Space or Enter from the keyboard`, async () => {
    const { frame } = mountFrames(scene);
    await userEvent.tab();
    await userEvent.keyboard(`{Enter}`);
    await userEvent.tab();
    await userEvent.keyboard(` `);
    expect(toggles(frame()).map((toggle) => toggle.checked)).toEqual([
      true,
      true
    ]);
  });

  it(`covering a container is revealed by a click too`, async () => {
    const { frame } = mountFrames(
      message([
        {
          type: ComponentType.Container,
          spoiler: true,
          components: [text(`Grove Warden`)]
        }
      ])
    );
    await userEvent.click(find(frame(), `label`));
    expect(findCheckbox(frame()).checked).toBe(true);
  });
});

describe(`buttons`, () => {
  it(`do nothing when clicked, and a link button never navigates`, async () => {
    const { frame } = mountFrames(
      message([
        text(`Act`),
        row([
          {
            type: ComponentType.Button,
            customId: `go`,
            label: `Go`,
            style: ButtonStyle.Primary
          },
          {
            type: ComponentType.Button,
            label: `Docs`,
            style: ButtonStyle.Link,
            url: `https://discord.com/developers/docs`
          }
        ])
      ])
    );
    const before = location.href;
    const markup = frame().outerHTML;
    for (const button of frame().querySelectorAll(`button`)) {
      // oxlint-disable-next-line no-await-in-loop -- one click after another, in order.
      await userEvent.click(button);
    }
    expect(location.href).toBe(before);
    expect(frame().outerHTML).toBe(markup);
  });
});

/** A modal with one of each field that can be played. */
const modalScene = (values?: Record<string, ModalValue>): SceneProps => ({
  messages: [],
  modal: {
    payload: {
      customId: `report`,
      title: `Report a bug`,
      components: [
        {
          type: ComponentType.Label,
          label: `Title`,
          component: {
            type: ComponentType.TextInput,
            customId: `title`,
            style: TextInputStyle.Short,
            maxLength: 5,
            placeholder: `A short title`
          }
        },
        {
          type: ComponentType.Label,
          label: `Details`,
          component: {
            type: ComponentType.TextInput,
            customId: `details`,
            style: TextInputStyle.Paragraph,
            maxLength: 100
          }
        },
        {
          type: ComponentType.Label,
          label: `Follow up`,
          component: { type: ComponentType.Checkbox, customId: `follow` }
        },
        {
          type: ComponentType.Label,
          label: `Where`,
          component: {
            type: ComponentType.CheckboxGroup,
            customId: `where`,
            options: options([`Desktop`, `Mobile`, `Web`])
          }
        },
        {
          type: ComponentType.Label,
          label: `How bad`,
          component: {
            type: ComponentType.RadioGroup,
            customId: `severity`,
            options: options([`Low`, `High`])
          }
        },
        {
          type: ComponentType.Label,
          label: `Area`,
          component: {
            type: ComponentType.StringSelect,
            customId: `area`,
            options: options([`Login`, `Voice`])
          }
        }
      ]
    },
    ...(values === undefined ? {} : { values })
  }
});

const box = (frame: HTMLElement, index: number): HTMLElement => {
  const boxes = frame.querySelectorAll(byClass(textInputStyles.box));
  const element = boxes[index];
  if (!(element instanceof HTMLElement)) {
    throw new TypeError(`No box ${String(index)}.`);
  }
  return element;
};

const role = (frame: HTMLElement, name: string, label: string): HTMLElement => {
  const element = [...frame.querySelectorAll(`[role="${name}"]`)].find(
    (candidate) => candidate.textContent.startsWith(label)
  );
  if (!(element instanceof HTMLElement)) {
    throw new TypeError(`No ${name} ${label}.`);
  }
  return element;
};

describe(`a modal`, () => {
  it(`takes typing in a text input, no longer than its \`maxLength\``, async () => {
    const { frame } = mountFrames(modalScene());
    await userEvent.click(box(frame(), 0));
    await userEvent.keyboard(`Crashes`);
    expect(box(frame(), 0).textContent).toBe(`Crash`);
  });

  it(`counts down a paragraph's characters as they are typed, with its line breaks`, async () => {
    const { frame } = mountFrames(modalScene());
    await userEvent.click(box(frame(), 1));
    await userEvent.keyboard(`Hi{Enter}there`);
    expect(
      find(box(frame(), 1), byClass(textInputStyles.lines)).textContent
    ).toBe(`Hi\nthere`);
    expect(
      find(box(frame(), 1), byClass(textInputStyles.counter)).textContent
    ).toBe(`92`);
  });

  it(`ticks and unticks a checkbox, by click or by Space`, async () => {
    const { frame } = mountFrames(modalScene());
    const checkbox = (): HTMLElement => role(frame(), `checkbox`, `Follow up`);
    await userEvent.click(checkbox());
    expect(checkbox().getAttribute(`aria-checked`)).toBe(`true`);
    checkbox().focus();
    await userEvent.keyboard(` `);
    expect(checkbox().getAttribute(`aria-checked`)).toBe(`false`);
  });

  it(`ticks several options of a checkbox group`, async () => {
    const { frame } = mountFrames(modalScene());
    await userEvent.click(role(frame(), `checkbox`, `Desktop`));
    await userEvent.click(role(frame(), `checkbox`, `Web`));
    expect(
      [`Desktop`, `Mobile`, `Web`].map((label) =>
        role(frame(), `checkbox`, label).getAttribute(`aria-checked`)
      )
    ).toEqual([`true`, `false`, `true`]);
  });

  it(`chooses one option of a radio group, by click or by the arrow keys`, async () => {
    const { frame } = mountFrames(modalScene());
    await userEvent.click(role(frame(), `radio`, `Low`));
    expect(role(frame(), `radio`, `Low`).getAttribute(`aria-checked`)).toBe(
      `true`
    );
    await userEvent.keyboard(`{ArrowDown}`);
    expect(role(frame(), `radio`, `Low`).getAttribute(`aria-checked`)).toBe(
      `false`
    );
    expect(role(frame(), `radio`, `High`).getAttribute(`aria-checked`)).toBe(
      `true`
    );
    expect(document.activeElement).toBe(role(frame(), `radio`, `High`));
  });

  it(`opens a string select over the modal and shows what was chosen`, async () => {
    const { frame } = mountFrames(modalScene());
    await userEvent.click(control(frame()));
    const list = listbox(frame());
    expect(list).not.toBeNull();
    // Below its control, as in a message.
    const top = list?.getBoundingClientRect().top ?? 0;
    expect(
      Math.round(top - control(frame()).getBoundingClientRect().bottom)
    ).toBe(8);
    await userEvent.click(optionNamed(frame(), `Voice`));
    expect(listbox(frame())).toBeNull();
    expect(shown(frame())).toEqual([`Voice`]);
  });

  it(`starts from the scene's \`values\``, async () => {
    const { frame } = mountFrames(
      modalScene({
        title: `Lag`,
        follow: true,
        severity: `high`,
        area: [`login`]
      })
    );
    expect(box(frame(), 0).textContent).toBe(`Lag`);
    expect(
      role(frame(), `checkbox`, `Follow up`).getAttribute(`aria-checked`)
    ).toBe(`true`);
    expect(role(frame(), `radio`, `High`).getAttribute(`aria-checked`)).toBe(
      `true`
    );
    expect(shown(frame())).toEqual([`Login`]);
    await userEvent.click(box(frame(), 0));
    await userEvent.keyboard(`!`);
    expect(box(frame(), 0).textContent).toBe(`Lag!`);
  });
});

describe(`frames of one scene in one document`, () => {
  const scene = message([text(`Pick`), collapsible(), row([select()])]);

  it(`play independently: what is opened or chosen in one stays there`, async () => {
    const { frame } = mountFrames(scene, { count: 2 });
    await userEvent.click(trigger(frame(0)));
    await userEvent.click(control(frame(1)));
    await userEvent.click(optionNamed(frame(1), `N3`));
    expect(isExpanded(frame(0))).toBe(true);
    expect(isExpanded(frame(1))).toBe(false);
    expect(shown(frame(0))).toEqual([]);
    expect(shown(frame(1))).toEqual([`N3`]);
  });

  it(`each anchor their own open list, so one frame's list is never drawn under the other's control`, async () => {
    const { frame } = mountFrames(scene, { count: 2 });
    await userEvent.click(control(frame(1)));
    const list = listbox(frame(1));
    expect(list).not.toBeNull();
    const below = control(frame(1)).getBoundingClientRect();
    const rect = list?.getBoundingClientRect();
    expect(Math.round((rect?.top ?? 0) - below.bottom)).toBe(8);
    expect(Math.round((rect?.left ?? 0) - below.left)).toBe(0);
    // A press in the other frame is not "outside" this one.
    await userEvent.click(trigger(frame(0)));
    expect(listbox(frame(1))).not.toBeNull();
    // And the other frame's list, opened too, sits under its own control.
    await userEvent.click(control(frame(0)));
    const first = listbox(frame(0))?.getBoundingClientRect();
    expect(
      Math.round(
        (first?.top ?? 0) - control(frame(0)).getBoundingClientRect().bottom
      )
    ).toBe(8);
  });
});

describe(`resetting`, () => {
  it(`returns to the scene's starting state when the provider gets a new key`, async () => {
    const scene = message([text(`Pick`), collapsible(), row([select()])]);
    const { frame, render } = mountFrames(scene);
    await userEvent.click(trigger(frame()));
    await userEvent.click(control(frame()));
    await userEvent.click(optionNamed(frame(), `N4`));
    render({ reset: 1 });
    expect(isExpanded(frame())).toBe(false);
    expect(shown(frame())).toEqual([]);
  });
});

describe(`a scene that changes while it is played`, () => {
  it(`keeps what was played where it still names something`, async () => {
    const scene = message([text(`Pick`), collapsible(), row([select()])]);
    const { frame, render } = mountFrames(scene);
    await userEvent.click(trigger(frame()));
    await userEvent.click(control(frame()));
    await userEvent.click(optionNamed(frame(), `N4`));
    await userEvent.click(control(frame()));
    // An edit elsewhere: the text and an option's label.
    render({
      scene: message([
        text(`Pick one`),
        collapsible(),
        row([
          select({
            options: [
              { label: `Beginner`, value: `n5` },
              { label: `N4`, value: `n4` },
              { label: `N3`, value: `n3` }
            ]
          })
        ])
      ])
    });
    expect(isExpanded(frame())).toBe(true);
    expect(listbox(frame())).not.toBeNull();
    expect(shown(frame())).toEqual([`N4`]);
  });

  it(`drops what no longer names anything, and shows the scene's own state instead`, async () => {
    const { frame, render } = mountFrames(
      message([text(`Pick`), row([select()])])
    );
    await userEvent.click(control(frame()));
    await userEvent.click(optionNamed(frame(), `N4`));
    await userEvent.click(control(frame()));
    // The chosen option is gone, and the open select now has another `customId`.
    render({
      scene: message([
        text(`Pick`),
        row([
          select({
            customId: `grade`,
            options: options([`N5`, `N3`], [`N3`])
          })
        ])
      ])
    });
    expect(listbox(frame())).toBeNull();
    expect(shown(frame())).toEqual([`N3`]);
  });

  it(`shows a new \`openSelect\` from the scene even after a list was closed by playing`, async () => {
    const scene = message([text(`Pick`), row([select()])]);
    const { frame, render } = mountFrames(scene);
    await userEvent.click(control(frame()));
    await userEvent.keyboard(`{Escape}`);
    render({
      scene: {
        ...scene,
        messages: [{ ...scene.messages[0], openSelect: `level` }]
      }
    });
    expect(listbox(frame())).not.toBeNull();
  });

  it(`forgets a chosen option the select no longer has, so it does not count against \`maxValues\``, async () => {
    const { frame, render } = mountFrames(several([`N5`, `N4`, `N3`]));
    await userEvent.click(control(frame()));
    await userEvent.click(optionNamed(frame(), `N5`));
    await userEvent.click(optionNamed(frame(), `N4`));
    render({ scene: several([`N5`, `N3`]) });
    await userEvent.click(optionNamed(frame(), `N3`));
    expect(shown(frame())).toEqual([`N5`, `N3`]);
  });
});

describe(`a provider that is not playing`, () => {
  it(`keeps the state it reached and ignores the pointer and the keyboard`, async () => {
    const scene = message([text(`||secret||`), collapsible(), row([select()])]);
    const { frame, render } = mountFrames(scene);
    await userEvent.click(trigger(frame()));
    await userEvent.click(find(frame(), `label`));
    render({ playing: false });
    expect(isExpanded(frame())).toBe(true);
    expect(findCheckbox(frame()).checked).toBe(true);
    expect(trigger(frame()).getAttribute(`tabindex`)).toBeNull();
    await userEvent.click(trigger(frame()));
    await userEvent.click(control(frame()));
    expect(isExpanded(frame())).toBe(true);
    expect(listbox(frame())).toBeNull();
  });

  it(`does not reveal a spoiler, which the browser would otherwise toggle on its own`, async () => {
    const { frame } = mountFrames(message([text(`||secret||`)]), {
      playing: false
    });
    await userEvent.click(find(frame(), `label`));
    expect(findCheckbox(frame()).checked).toBe(false);
  });

  it(`does not take input into a modal's fields`, async () => {
    const { frame } = mountFrames(modalScene(), { playing: false });
    expect(frame().querySelector(`input, textarea, [role]`)).toBeNull();
    await userEvent.click(find(frame(), byClass(checkboxFieldStyles.field)));
    await userEvent.click(box(frame(), 0));
    await userEvent.keyboard(`Lag`);
    expect(
      frame().querySelector(byClass(checkboxMarkStyles.ticked))
    ).toBeNull();
    expect(box(frame(), 0).textContent).toBe(`A short title`);
  });
});
