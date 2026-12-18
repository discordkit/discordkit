import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi
} from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import type { FileSnapshot, SaveResult } from "../../bridge/protocol.js";
import type { Backend } from "../backend/backend.js";
import "../global.css";
import { Studio } from "../Studio.js";

/**
 * Frames that play, as Figma's code layers do. A frame is a still canvas object, where a click picks a component, until its Play is pressed; then what it draws takes the pointer and the keyboard as Discord would, so an author can feel a card and not only look at it. What a person relies on: each frame plays on its own, and the others stay as they were; stopping keeps what was reached; Reset returns to the scene, and a frame that was never played is exactly what `render` draws; nothing played ever reaches the file, the history or the browser's storage; while a frame plays, nothing the person does inside it is taken by the canvas or by Studio's shortcuts (a drag that moves the frame, a Delete that removes it, an arrow that walks the selection), but the wheel still moves the camera; and no link in a frame ever takes Studio away.
 */

interface FakeFile {
  backend: Backend;
  saves: string[];
}

const fakeFile = (initial: string): FakeFile => {
  let text = initial;
  let version = 1;
  const saves: string[] = [];
  const snapshot = (): FileSnapshot => ({
    exists: true,
    name: `card.json`,
    path: `/work/card.json`,
    version: String(version),
    text
  });
  return {
    saves,
    backend: {
      kind: `file`,
      load: async () => {
        await Promise.resolve();
        return snapshot();
      },
      save: async (next, baseVersion): Promise<SaveResult> => {
        await Promise.resolve();
        if (baseVersion !== String(version)) {
          return { saved: false, current: snapshot(), message: `changed` };
        }
        saves.push(next);
        text = next;
        version++;
        return { saved: true, version: String(version) };
      },
      subscribe: () => () => undefined,
      attachmentUrl: () => null
    }
  };
};

/** Mounts Studio, and returns a way to unmount it early (a reload). Storage starts empty unless `keep`: every spec's file has the same path. */
const mount = (backend: Backend, { keep = false } = {}): (() => void) => {
  if (!keep) localStorage.clear();
  window.scrollTo(0, 0);
  const host = document.createElement(`div`);
  document.body.append(host);
  const root = createRoot(host);
  let mounted = true;
  const unmount = (): void => {
    if (!mounted) return;
    mounted = false;
    root.unmount();
    host.remove();
  };
  onTestFinished(unmount);
  flushSync(() => root.render(<Studio backend={backend} />));
  return unmount;
};

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/** A card with something of each kind that plays: a collapsible item, an overflow menu beside a button, and a string select. */
const card = {
  flags: 32_768,
  components: [
    {
      type: 17,
      components: [
        { type: 10, content: `Patch notes` },
        // A spoiler is drawn differently inside a play provider, even a stopped one, so a frame with a provider cannot pass for one without.
        { type: 10, content: `||Out on Friday||` },
        {
          type: 24,
          items: [
            {
              label: `Fixes`,
              components: [{ type: 10, content: `Cows can't stack anymore` }]
            }
          ]
        },
        {
          type: 1,
          components: [
            { type: 2, style: 1, label: `Upvote`, custom_id: `up` },
            {
              type: 25,
              groups: [
                {
                  components: [
                    { type: 26, custom_id: `pin`, label: `Pin notes`, style: 1 }
                  ]
                }
              ]
            }
          ]
        },
        {
          type: 1,
          components: [
            {
              type: 3,
              custom_id: `level`,
              placeholder: `Pick a level`,
              options: [
                { label: `N5`, value: `n5` },
                { label: `N4`, value: `n4` }
              ]
            }
          ]
        }
      ]
    }
  ]
};

const cardScene = json({ messages: [{ payload: card }] });

/** A modal with a text input and a radio group, the fields that take typing and the arrow keys. */
const modalScene = json({
  messages: [],
  modal: {
    payload: {
      custom_id: `team`,
      title: `Team Setup`,
      components: [
        {
          type: 18,
          label: `Team name`,
          component: { type: 4, custom_id: `name`, style: 1 }
        },
        {
          type: 18,
          label: `Size`,
          component: {
            type: 21,
            custom_id: `size`,
            options: [
              { label: `Small`, value: `small` },
              { label: `Large`, value: `large` }
            ]
          }
        }
      ]
    }
  }
});

/** Each kind of link the renderer draws as an `<a href>`: one in message text, an embed's title and author, and an ephemeral message's "Dismiss message". */
const linkScene = json({
  messages: [
    {
      ephemeral: true,
      payload: {
        content: `Read the [patch notes](https://example.com/notes) first.`,
        embeds: [
          {
            title: `Embed title`,
            url: `https://example.com/title`,
            author: { name: `Embed author`, url: `https://example.com/author` },
            description: `An embed with links.`
          }
        ]
      }
    }
  ]
});

const nextFrame = async (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });

const pause = async (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Where every frame is on screen, to tell when they have stopped moving and whether one moved. */
const frameBoxes = (): string =>
  JSON.stringify(
    [...document.querySelectorAll(`[data-testid="frame"]`)].map((frame) =>
      frame.getBoundingClientRect()
    )
  );

/** Waits for the canvas to place its camera and the frames to stop moving, so a click aims where the frame will be. */
const settled = async (): Promise<void> => {
  let last = ``;
  for (let count = 0; count < 90; count++) {
    // oxlint-disable-next-line no-await-in-loop -- one animation frame at a time, until the frames stop moving.
    await nextFrame();
    const now = frameBoxes();
    if (count >= 5 && now === last) return;
    last = now;
  }
};

/** Waits for the frames to draw the file and for the issues drawer to show its findings (until then it reports the empty form Studio starts with), since the drawer's height moves the first fit, and then for the frames to stop moving. */
const drawn = async (count = 2): Promise<void> => {
  await vi.waitFor(() => {
    expect(
      document.querySelectorAll(
        `[data-testid="preview-viewport"] [data-discordkit-preview-scene]`
      )
    ).toHaveLength(count);
    expect(
      page.getByTestId(`issues-drawer`).element().textContent
    ).not.toContain(`nothing to draw`);
  });
  await settled();
};

const frames = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>(`[data-testid="frame"]`)
];

const drawing = (index: number): HTMLElement => {
  const element = frames()[index]?.querySelector<HTMLElement>(
    `[data-testid="preview-viewport"]`
  );
  if (element === null || element === undefined) {
    throw new Error(`There is no frame ${String(index)}.`);
  }
  return element;
};

const frameLocator = (index: number) => page.getByTestId(`frame`).nth(index);

const playButton = (index: number) =>
  frameLocator(index).getByRole(`button`, { name: /^Play the / });

const resetButton = (index: number) =>
  frameLocator(index).getByRole(`button`, { name: /^Reset the / });

/** The collapsible item's label in a frame, by its text: it has a role only while the frame plays. */
const fixes = (index: number) =>
  page.getByTestId(`preview-viewport`).nth(index).getByText(`Fixes`);

/** The drawn box of the modal's text input in a frame: a press on it puts the caret in the input it holds, which is visually hidden. */
const textBox = (index: number): HTMLElement => {
  const input = drawing(index).querySelector(`input[type="text"]`);
  if (!(input?.parentElement instanceof HTMLElement)) {
    throw new TypeError(
      `Frame ${String(index)} draws no text input to type into.`
    );
  }
  return input.parentElement;
};

const isOpen = (index: number): boolean =>
  drawing(index).textContent.includes(`Cows can't stack anymore`);

const isPlaying = (index: number): boolean =>
  frames()[index]?.querySelector(`[data-testid="frame-playing"]`) !== null;

/** Whether a frame's highlight of one kind is showing, and what its label says. */
const highlight = (
  index: number,
  kind: `hover` | `selected`
): { shown: boolean; label: string } => {
  const element = frames()[index]?.querySelector<HTMLElement>(
    `[data-testid="highlight-${kind}"]`
  );
  if (element === null || element === undefined) {
    throw new Error(`The frame has no ${kind} highlight.`);
  }
  return {
    shown: element.hasAttribute(`data-shown`),
    label: element.textContent
  };
};

const selectedRow = () =>
  page.getByRole(`row`, { selected: true }).elements().at(0)?.textContent;

const sceneHeading = () =>
  page.getByRole(`heading`, { name: `Scene`, exact: true });

/** Three columns, as Studio is mostly used, so each frame is big enough to aim at. */
const wide = async (): Promise<() => Promise<void>> => {
  await page.viewport(1440, 900);
  return async () => page.viewport(414, 896);
};

/** What a storage area holds, to compare before and after. */
const contents = (storage: Storage): string =>
  JSON.stringify(
    Array.from({ length: storage.length }, (_, index) => {
      const key = storage.key(index) ?? ``;
      return [key, storage.getItem(key)];
    })
  );

/** Whether a click on each link in a frame was kept from following it, and whether Studio's address changed. */
const clickLinks = async (index: number): Promise<boolean[]> => {
  const prevented: boolean[] = [];
  const start = location.href;
  for (const name of [
    `patch notes`,
    `Embed title`,
    `Embed author`,
    `Dismiss message`
  ]) {
    const link = page
      .getByTestId(`preview-viewport`)
      .nth(index)
      .getByRole(`link`, { name });
    // Heard on the link itself, after Studio's handlers on the way down have had their say.
    link
      .element()
      .addEventListener(
        `click`,
        (event) => prevented.push(event.defaultPrevented),
        { once: true }
      );
    // oxlint-disable-next-line no-await-in-loop -- one link at a time.
    await userEvent.click(link);
  }
  expect(location.href).toBe(start);
  return prevented;
};

const inCanvas = (): boolean[] => {
  const canvas = page
    .getByRole(`region`, { name: `Canvas` })
    .element()
    .getBoundingClientRect();
  const drawer = page
    .getByTestId(`issues-drawer`)
    .element()
    .getBoundingClientRect();
  return page
    .getByTestId(`preview-viewport`)
    .elements()
    .map((element) => {
      const box = element.getBoundingClientRect();
      return box.top >= canvas.top && box.bottom <= drawer.top + 0.5;
    });
};

describe(`playing a frame`, () => {
  beforeEach(wide);
  it(`plays only the frame whose Play was pressed: its collapsible item opens, and the other frame stays as the scene draws it`, async () => {
    mount(fakeFile(cardScene).backend);
    await drawn();
    await userEvent.click(playButton(1));
    await expect.element(playButton(1)).toHaveAttribute(`aria-pressed`, `true`);
    await userEvent.click(fixes(1));
    await vi.waitFor(() => expect(isOpen(1)).toBe(true));
    expect(isOpen(0)).toBe(false);
    // The still frame's label is a picture of a label, with nothing to press.
    expect(drawing(0).querySelector(`[aria-expanded]`)).toBeNull();
    expect(isPlaying(0)).toBe(false);
  });

  it(`opens an overflow menu and a select in the playing frame alone, and closes them on Escape`, async () => {
    mount(fakeFile(cardScene).backend);
    await drawn();
    await userEvent.click(playButton(0));
    await userEvent.click(
      page
        .getByTestId(`preview-viewport`)
        .nth(0)
        .getByRole(`button`, { name: `More actions` })
    );
    await expect
      .element(page.getByTestId(`preview-viewport`).nth(0).getByRole(`menu`))
      .toBeVisible();
    expect(drawing(1).querySelector(`[role="menu"]`)).toBeNull();
    await userEvent.keyboard(`{Escape}`);
    await vi.waitFor(() =>
      expect(drawing(0).querySelector(`[role="menu"]`)).toBeNull()
    );
    await userEvent.click(
      page
        .getByTestId(`preview-viewport`)
        .nth(0)
        .getByRole(`combobox`, { name: `Pick a level` })
    );
    await expect
      .element(page.getByTestId(`preview-viewport`).nth(0).getByRole(`listbox`))
      .toBeVisible();
    expect(drawing(1).querySelector(`[role="listbox"]`)).toBeNull();
  });

  it(`picks a component clicked in a still frame, and never one clicked in a playing frame, which is the component's to answer`, async () => {
    mount(fakeFile(cardScene).backend);
    await drawn();
    await userEvent.click(playButton(1));
    await userEvent.click(
      page.getByTestId(`preview-viewport`).nth(1).getByText(`Patch notes`)
    );
    await pause(200);
    expect(selectedRow()).toBeUndefined();
    await expect.element(sceneHeading()).toBeVisible();
    expect(highlight(1, `selected`).shown).toBe(false);
    // The same click in the still frame picks the text, in the tree and in every frame that is not playing.
    await userEvent.click(
      page.getByTestId(`preview-viewport`).nth(0).getByText(`Patch notes`)
    );
    await vi.waitFor(() => expect(selectedRow()).toMatch(/^Text Display/));
    await vi.waitFor(() =>
      expect(highlight(0, `selected`)).toMatchObject({
        shown: true,
        label: `Text Display · Patch notes`
      })
    );
    expect(highlight(1, `selected`).shown).toBe(false);
    // The pointer over a playing frame shows nothing to pick.
    await userEvent.hover(
      page.getByTestId(`preview-viewport`).nth(1).getByText(`Upvote`)
    );
    await pause(150);
    expect(highlight(1, `hover`).shown).toBe(false);
  });

  it(`keeps what was reached when stopped, and is a still object again, where a click picks`, async () => {
    mount(fakeFile(cardScene).backend);
    await drawn();
    await userEvent.click(playButton(1));
    await userEvent.click(fixes(1));
    await vi.waitFor(() => expect(isOpen(1)).toBe(true));
    await userEvent.click(playButton(1));
    await expect
      .element(playButton(1))
      .toHaveAttribute(`aria-pressed`, `false`);
    expect(isPlaying(1)).toBe(false);
    expect(isOpen(1)).toBe(true);
    // A click on the label now picks the item instead of closing it.
    await userEvent.click(fixes(1));
    await vi.waitFor(() =>
      expect(selectedRow()).toMatch(/^Collapsible Item\s*Fixes/)
    );
    expect(isOpen(1)).toBe(true);
  });

  it(`resets to what the scene describes, playing on if it was playing; never played, or reset while stopped, it is drawn with no play machinery at all`, async () => {
    mount(fakeFile(cardScene).backend);
    await drawn();
    // Never played: Reset has nothing to do.
    await expect.element(resetButton(1)).toBeDisabled();
    const unplayed = drawing(1).innerHTML;
    await userEvent.click(playButton(1));
    await userEvent.click(fixes(1));
    await vi.waitFor(() => expect(isOpen(1)).toBe(true));
    await userEvent.click(resetButton(1));
    await vi.waitFor(() => expect(isOpen(1)).toBe(false));
    expect(isPlaying(1)).toBe(true);
    // Still playing: the label opens again.
    await userEvent.click(fixes(1));
    await vi.waitFor(() => expect(isOpen(1)).toBe(true));
    // Stopped and reset, the drawing is again exactly what it was before it was ever played: what `render` draws.
    await userEvent.click(playButton(1));
    await userEvent.click(resetButton(1));
    await vi.waitFor(() => expect(drawing(1).innerHTML).toBe(unplayed));
    await expect.element(resetButton(1)).toBeDisabled();
  });

  it(`writes nothing of play to the file, the history or the browser's storage, and a reload starts every frame still`, async () => {
    const file = fakeFile(cardScene);
    const unmount = mount(file.backend);
    await drawn();
    // The camera is kept a moment after it settles; wait for that, so only what playing writes would differ.
    await pause(500);
    const local = contents(localStorage);
    const session = contents(sessionStorage);
    await userEvent.click(playButton(0));
    await userEvent.click(playButton(1));
    await userEvent.click(fixes(0));
    await userEvent.click(
      page
        .getByTestId(`preview-viewport`)
        .nth(1)
        .getByRole(`combobox`, { name: `Pick a level` })
    );
    await userEvent.click(page.getByRole(`option`, { name: `N4` }));
    await userEvent.click(playButton(0));
    await userEvent.click(resetButton(1));
    await pause(500);
    expect(file.saves).toStrictEqual([]);
    expect(contents(localStorage)).toBe(local);
    expect(contents(sessionStorage)).toBe(session);
    await expect
      .element(page.getByRole(`button`, { name: /^Undo/ }))
      .toBeDisabled();
    unmount();
    mount(file.backend, { keep: true });
    await drawn();
    expect([isPlaying(0), isPlaying(1)]).toStrictEqual([false, false]);
    expect([isOpen(0), isOpen(1)]).toStrictEqual([false, false]);
    await expect.element(resetButton(0)).toBeDisabled();
  });

  it(`says a frame is playing in words beside its name, and stops saying so when it stops`, async () => {
    mount(fakeFile(cardScene).backend);
    await drawn();
    await userEvent.click(playButton(0));
    await expect
      .element(frameLocator(0).getByTestId(`frame-playing`))
      .toHaveTextContent(`Playing`);
    expect(isPlaying(1)).toBe(false);
    // Outlined in the accent colour too, but never in colour alone.
    expect(getComputedStyle(drawing(0)).boxShadow).not.toBe(
      getComputedStyle(drawing(1)).boxShadow
    );
    await userEvent.click(playButton(0));
    await vi.waitFor(() => expect(isPlaying(0)).toBe(false));
  });

  it(`names each frame's controls after the frame, and never drags or selects the frame from them`, async () => {
    mount(fakeFile(cardScene).backend);
    await drawn();
    await expect
      .element(
        page.getByRole(`button`, { name: `Play the iPhone 14 Pro frame` })
      )
      .toBeVisible();
    await expect
      .element(
        page.getByRole(`button`, { name: `Reset the Laptop 1280 × 800 frame` })
      )
      .toBeVisible();
    const before = frameBoxes();
    await userEvent.dragAndDrop(
      playButton(1),
      page.getByTestId(`frame-name`).first()
    );
    // Reset is disabled on a frame never played; a press on it is still not a press on the frame's name.
    await userEvent.dragAndDrop(
      resetButton(0),
      page.getByTestId(`frame-name`).nth(1),
      { force: true }
    );
    await settled();
    expect(frameBoxes()).toBe(before);
    // Pressing them leaves the selection as it was: nothing.
    await expect.element(sceneHeading()).toBeVisible();
    // Keys on them are theirs: Delete on a selected frame's Play does not remove the frame, and Escape does not take the focus from it.
    await userEvent.click(page.getByTestId(`frame-name`).nth(1));
    playButton(1).element().focus();
    await userEvent.keyboard(`{Delete}`);
    await pause(300);
    expect(frames()).toHaveLength(2);
    await userEvent.keyboard(`{Escape}`);
    expect(document.activeElement).toBe(playButton(1).element());
  });
});

describe(`a playing frame keeps the canvas and Studio out of its way`, () => {
  beforeEach(wide);
  it(`never moves, brushes or changes the selection from a press, a drag or a double-click inside it`, async () => {
    mount(fakeFile(cardScene).backend);
    await drawn();
    // The frame is selected, as it would be after pressing its name, so a press that reached the canvas would move or deselect it.
    await userEvent.click(page.getByTestId(`frame-name`).nth(1));
    const properties = page.getByRole(`region`, {
      name: `iPhone 14 Pro viewport`
    });
    await expect.element(properties).toBeVisible();
    await userEvent.click(playButton(1));
    const before = frameBoxes();
    await userEvent.dragAndDrop(
      page.getByTestId(`preview-viewport`).nth(1).getByText(`Patch notes`),
      page.getByTestId(`preview-viewport`).nth(0).getByText(`Upvote`)
    );
    await userEvent.dblClick(fixes(1));
    await settled();
    expect(frameBoxes()).toBe(before);
    await expect.element(properties).toBeVisible();
    expect(frames()).toHaveLength(2);
  });

  it(`still pans the canvas under the wheel over a playing frame, since frames do not scroll inside`, async () => {
    mount(fakeFile(cardScene).backend);
    await drawn();
    await userEvent.click(playButton(1));
    const before = frameBoxes();
    const box = drawing(1).getBoundingClientRect();
    drawing(1).dispatchEvent(
      new WheelEvent(`wheel`, {
        bubbles: true,
        cancelable: true,
        deltaY: 120,
        clientX: box.left + 20,
        clientY: box.top + 20
      })
    );
    await settled();
    expect(frameBoxes()).not.toBe(before);
  });

  it(`gives every key typed into a modal's text input to the frame: no frame removed, moved or deselected, no tool changed`, async () => {
    const file = fakeFile(modalScene);
    mount(file.backend);
    await drawn();
    await userEvent.click(page.getByTestId(`frame-name`).nth(1));
    const properties = page.getByRole(`region`, {
      name: `iPhone 14 Pro viewport`
    });
    await expect.element(properties).toBeVisible();
    await userEvent.click(playButton(1));
    const before = frameBoxes();
    await userEvent.click(textBox(1));
    // V and H are the select and hand tools' letters in tldraw; Delete and Backspace remove a selected frame; the arrows nudge it; Escape deselects it.
    await userEvent.keyboard(
      `Vh Team{Backspace}{Delete}{ArrowLeft}{ArrowRight}{Escape}`
    );
    await vi.waitFor(() => expect(drawing(1).textContent).toContain(`Vh Tea`));
    expect(drawing(0).textContent).not.toContain(`Vh Tea`);
    await settled();
    expect(frames()).toHaveLength(2);
    expect(frameBoxes()).toBe(before);
    await expect.element(properties).toBeVisible();
    await expect
      .element(page.getByRole(`radio`, { name: `Select` }))
      .toBeChecked();
    expect(file.saves).toStrictEqual([]);
  });

  it(`leaves the arrow keys and Escape in a radio group to the frame, never walking or clearing the selected component`, async () => {
    mount(fakeFile(modalScene).backend);
    await drawn();
    await userEvent.click(playButton(1));
    // A component picked in the still frame, which the arrows would walk and Escape would clear.
    await userEvent.click(
      page
        .getByTestId(`preview-viewport`)
        .nth(0)
        .getByText(/^Team name/)
    );
    await vi.waitFor(() => expect(selectedRow()).toMatch(/^Label\s*Team name/));
    await userEvent.click(
      page.getByTestId(`preview-viewport`).nth(1).getByRole(`radio`, {
        name: `Small`
      })
    );
    await userEvent.keyboard(`{ArrowDown}`);
    await expect
      .element(
        page.getByTestId(`preview-viewport`).nth(1).getByRole(`radio`, {
          name: `Large`
        })
      )
      .toHaveAttribute(`aria-checked`, `true`);
    await userEvent.keyboard(`{ArrowUp}{Escape}`);
    await pause(150);
    expect(selectedRow()).toMatch(/^Label\s*Team name/);
  });

  it(`leaves Ctrl+Z in a played text input to the browser, which takes back the typing, and never undoes an edit of the scene`, async () => {
    const file = fakeFile(modalScene);
    mount(file.backend);
    await drawn();
    // An edit of the scene, which Studio's undo would take back.
    await userEvent.click(page.getByRole(`radio`, { name: `Light` }));
    await vi.waitFor(() => expect(file.saves).toHaveLength(1));
    await userEvent.click(playButton(1));
    await userEvent.click(textBox(1));
    await userEvent.keyboard(`Owls`);
    await vi.waitFor(() => expect(drawing(1).textContent).toContain(`Owls`));
    await userEvent.keyboard(`{Control>}z{/Control}`);
    await vi.waitFor(() =>
      expect(drawing(1).textContent).not.toContain(`Owls`)
    );
    await pause(300);
    expect(file.saves).toHaveLength(1);
    expect(file.saves[0]).toContain(`"light"`);
  });
});

describe(`links in a frame`, () => {
  beforeEach(wide);
  it(`never follows a link clicked in a still frame or in a playing one, so Studio is never left or a tab opened`, async () => {
    mount(fakeFile(linkScene).backend);
    await drawn();
    await expect(clickLinks(0)).resolves.toStrictEqual([
      true,
      true,
      true,
      true
    ]);
    await userEvent.click(playButton(1));
    await expect(clickLinks(1)).resolves.toStrictEqual([
      true,
      true,
      true,
      true
    ]);
  });

  // In a still frame a middle press is the canvas's (it pans), so it never reaches a link; in a playing frame it does.
  it(`never opens a link from a middle click in a playing frame, which opens a tab without a click event`, async () => {
    mount(fakeFile(linkScene).backend);
    await drawn();
    await userEvent.click(playButton(0));
    const link = page
      .getByTestId(`preview-viewport`)
      .nth(0)
      .getByRole(`link`, { name: `patch notes` });
    const prevented: boolean[] = [];
    link
      .element()
      .addEventListener(`auxclick`, (event) =>
        prevented.push(event.defaultPrevented)
      );
    await userEvent.click(link, { button: `middle` });
    await vi.waitFor(() => expect(prevented).toStrictEqual([true]));
  });
});

describe(`the Design panel's Play and Reset`, () => {
  beforeEach(wide);
  it(`plays, stops and resets the selected frame from the keyboard, and Tab goes from the frame's Play into what it draws`, async () => {
    mount(fakeFile(cardScene).backend);
    await drawn();
    // The scene's settings list the viewports as buttons, the keyboard's way to a frame.
    page
      .getByRole(`button`, { name: `iPhone 14 Pro`, exact: true })
      .element()
      .focus();
    await userEvent.keyboard(`{Enter}`);
    const play = page.getByRole(`button`, {
      name: `Play the iPhone 14 Pro viewport`
    });
    await expect.element(play).toBeVisible();
    play.element().focus();
    await userEvent.keyboard(` `);
    await expect.element(play).toHaveAttribute(`aria-pressed`, `true`);
    await vi.waitFor(() => expect(isPlaying(1)).toBe(true));
    await expect.element(playButton(1)).toHaveAttribute(`aria-pressed`, `true`);
    // Into the frame: Tab from its Play button reaches the first thing it draws that takes the keyboard (the spoiler), and the next (the collapsible item).
    playButton(1).element().focus();
    await userEvent.keyboard(`{Tab}`);
    expect(drawing(1).contains(document.activeElement)).toBe(true);
    await userEvent.keyboard(`{Tab}`);
    expect(document.activeElement?.textContent).toContain(`Fixes`);
    await userEvent.keyboard(`{Enter}`);
    await vi.waitFor(() => expect(isOpen(1)).toBe(true));
    // And out again.
    await userEvent.keyboard(`{Shift>}{Tab}{Tab}{/Shift}`);
    expect(document.activeElement).toBe(playButton(1).element());
    // Stopped and reset from the panel.
    play.element().focus();
    await userEvent.keyboard(` `);
    await vi.waitFor(() => expect(isPlaying(1)).toBe(false));
    expect(isOpen(1)).toBe(true);
    page
      .getByRole(`button`, { name: `Reset the iPhone 14 Pro viewport` })
      .element()
      .focus();
    await userEvent.keyboard(`{Enter}`);
    await vi.waitFor(() => expect(isOpen(1)).toBe(false));
    expect(isOpen(0)).toBe(false);
  });
});

describe(`the first fit`, () => {
  beforeEach(wide);
  /** A scene tall enough that a fit made before the issues drawer takes its height leaves the frames' feet under it. */
  const tallScene = json({
    messages: Array.from({ length: 6 }, (_, index) => ({
      payload: {
        flags: 32_768,
        components: [
          {
            type: 17,
            components: [
              {
                type: 10,
                content: `## Update ${String(index + 1)}\nA line of notes.\nAnother line of notes.`
              }
            ]
          }
        ]
      }
    }))
  });

  it(`fits the frames into the canvas the issues drawer leaves, so no frame starts under the drawer`, async () => {
    mount(fakeFile(tallScene).backend);
    await drawn();
    await pause(400);
    await settled();
    expect(inCanvas()).toStrictEqual([true, true]);
  });

  it(`never fits again once the person has moved the camera, even when the canvas changes size`, async () => {
    mount(fakeFile(tallScene).backend);
    await drawn();
    await pause(400);
    await userEvent.click(page.getByRole(`button`, { name: /^Zoom, / }));
    await userEvent.click(page.getByRole(`menuitem`, { name: `Zoom in` }));
    await pause(300);
    await settled();
    const zoomed = frameBoxes();
    // Folding the drawer gives the canvas more height, which a fit would use.
    await userEvent.click(page.getByRole(`button`, { name: `Findings` }));
    await pause(400);
    await settled();
    expect(frameBoxes()).toBe(zoomed);
  });

  it(`opens on the camera kept for the file, not a fit`, async () => {
    const file = fakeFile(tallScene);
    const unmount = mount(file.backend);
    await drawn();
    await pause(400);
    await userEvent.click(page.getByRole(`button`, { name: /^Zoom, / }));
    await userEvent.click(page.getByRole(`menuitem`, { name: `Zoom to 100%` }));
    await pause(600);
    await settled();
    const kept = frameBoxes();
    unmount();
    mount(file.backend, { keep: true });
    await drawn();
    await pause(400);
    await settled();
    expect(frameBoxes()).toBe(kept);
  });
});
