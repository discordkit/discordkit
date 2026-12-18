import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import type { FileSnapshot, SaveResult } from "../../bridge/protocol.js";
import type { Backend } from "../backend/backend.js";
import "../global.css";
import { Studio } from "../Studio.js";

/**
 * Studio's canvas: one frame per viewport of the scene on tldraw's canvas, with the component under the pointer and the selected one highlighted as react-grab highlights them. What a person relies on: the frames are the scene's viewports (adding and removing one changes the scene, and nothing else does); a click on a component selects it in every frame, and never drags the frame; the arrow keys walk the tree from the canvas without taking the keys from fields; where they put a frame survives a reload and never reaches the scene; Studio's undo is the only undo; and tldraw's watermark is always there to be seen, as its licence requires.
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
  // In one column the page scrolls (a selection brings its form into view), and each spec starts at the top, as a page does.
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

const card = {
  flags: 32_768,
  components: [
    {
      type: 17,
      components: [
        { type: 10, content: `Question 4` },
        {
          type: 1,
          components: [{ type: 2, style: 2, label: `Answer`, custom_id: `a` }]
        }
      ]
    }
  ]
};

const scene = (extra: Record<string, unknown> = {}): string =>
  json({ messages: [{ payload: card }], ...extra });

const frames = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>(`[data-testid="frame"]`)
];

const nextFrame = async (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });

/** Where the first frame's name is on screen, to tell when the frames have stopped moving. */
const firstNameBox = (): string =>
  JSON.stringify(
    document
      .querySelector(`[data-testid="frame-name"]`)
      ?.getBoundingClientRect()
  );

/** Waits for the canvas to place its camera, which it does a couple of frames after the frames first draw (once they know their heights), so a click aims where the frame will be. */
const settled = async (): Promise<void> => {
  let last = ``;
  for (let count = 0; count < 60; count++) {
    // oxlint-disable-next-line no-await-in-loop -- one animation frame at a time, until the frames stop moving.
    await nextFrame();
    const now = firstNameBox();
    if (count >= 3 && now === last) return;
    last = now;
  }
};

const drawn = async (count: number): Promise<void> => {
  await vi.waitFor(() =>
    expect(
      document.querySelectorAll(
        `[data-testid="preview-viewport"] [data-discordkit-preview-scene]`
      )
    ).toHaveLength(count)
  );
  await settled();
};

/** The drawn "Answer" button in the frame at `index`. */
const answer = (index: number) =>
  page
    .getByTestId(`preview-viewport`)
    .nth(index)
    .getByRole(`button`, { name: `Answer` });

/** A frame's highlight of one kind, and whether it is showing and what its label says. */
const highlight = (
  frame: HTMLElement,
  kind: `hover` | `selected`
): { element: HTMLElement; shown: boolean; label: string } => {
  const element = frame.querySelector<HTMLElement>(
    `[data-testid="highlight-${kind}"]`
  );
  if (element === null) throw new Error(`The frame has no ${kind} highlight.`);
  return {
    element,
    shown: element.hasAttribute(`data-shown`),
    label: element.textContent
  };
};

const selectedLabels = (): string[] =>
  frames().map((frame) => {
    const { shown, label } = highlight(frame, `selected`);
    return shown ? label : ``;
  });

const near = (a: DOMRect, b: DOMRect | undefined): void => {
  expect(Math.abs(a.left - (b?.left ?? -99))).toBeLessThan(1);
  expect(Math.abs(a.top - (b?.top ?? -99))).toBeLessThan(1);
  expect(Math.abs(a.width - (b?.width ?? -99))).toBeLessThan(1);
  expect(Math.abs(a.height - (b?.height ?? -99))).toBeLessThan(1);
};

/** How far the phone's frame is from the desktop's, in the canvas's own pixels whatever the zoom. */
const gap = (): number => {
  const [desktop, phone] = page
    .getByTestId(`preview-viewport`)
    .elements()
    .map((drawing) => drawing.getBoundingClientRect());
  return Math.round((phone.left - desktop.right) / (desktop.width / 732));
};

/** The watermark tldraw draws on an unlicensed canvas, and whether it is the topmost thing at its own centre. */
const watermark = (): { element: HTMLElement; onTop: boolean } => {
  const element = document.querySelector<HTMLElement>(
    `[data-testid^="tl-watermark"]`
  );
  if (element === null) throw new Error(`There is no watermark.`);
  const box = element.getBoundingClientRect();
  const top = document.elementFromPoint(
    box.left + box.width / 2,
    box.top + box.height / 2
  );
  return { element, onTop: element.contains(top) };
};

const emptyCanvas = async (): Promise<void> =>
  userEvent.click(page.getByRole(`region`, { name: `Canvas` }), {
    position: { x: 4, y: 160 }
  });

describe(`the canvas`, () => {
  it(`shows one frame per viewport of the scene, in its order, each named for its device or its width`, async () => {
    mount(
      fakeFile(
        scene({
          viewports: [
            { device: `iphone-14-pro` },
            { width: 500 },
            { device: `desktop-1280x800` }
          ]
        })
      ).backend
    );
    await drawn(3);
    expect(
      page
        .getByTestId(`frame-name`)
        .elements()
        .map((name) => name.textContent)
    ).toStrictEqual([`iPhone 14 Pro`, `500 px`, `Laptop 1280 × 800`]);
    expect(
      page
        .getByTestId(`preview-viewport`)
        .elements()
        .map((drawing) => drawing.dataset.device)
    ).toStrictEqual([`iphone-14-pro`, `responsive`, `desktop-1280x800`]);
  });

  it(`selects a component clicked in a frame: its row, its form, and a highlight over it in every frame`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    await userEvent.click(answer(1));
    await expect
      .element(page.getByRole(`row`, { name: /^Button Answer/ }))
      .toHaveAttribute(`aria-selected`, `true`);
    await expect
      .element(page.getByRole(`textbox`, { name: `Label` }))
      .toHaveValue(`Answer`);
    // Each frame's highlight sits over its own drawing of the button, at the camera's zoom, named as the tree names it.
    await vi.waitFor(() => {
      expect(selectedLabels()).toStrictEqual([
        `Button · Answer · Secondary`,
        `Button · Answer · Secondary`
      ]);
      for (const [index, frame] of frames().entries()) {
        near(
          highlight(frame, `selected`).element.getBoundingClientRect(),
          answer(index).element().getBoundingClientRect()
        );
      }
    });
  });

  it(`never drags a frame from a press on a component, so picking one cannot move it`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    const before = frames()[1].getBoundingClientRect();
    await userEvent.dragAndDrop(
      answer(1),
      page.getByTestId(`frame-name`).first()
    );
    expect(frames()[1].getBoundingClientRect()).toStrictEqual(before);
  });

  it(`shows a frame's properties when its name is clicked, and the scene's when the empty canvas is`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    await userEvent.click(answer(0));
    await userEvent.click(page.getByTestId(`frame-name`).nth(1));
    await expect
      .element(page.getByRole(`region`, { name: `iPhone 14 Pro viewport` }))
      .toBeVisible();
    // Selecting the frame leaves no component selected.
    expect(selectedLabels()).toStrictEqual([``, ``]);
    await emptyCanvas();
    await expect
      .element(page.getByRole(`heading`, { name: `Scene`, exact: true }))
      .toBeVisible();
  });

  it(`adds a viewport to the scene from the toolbar, and removes one with Delete on its frame, never the last`, async () => {
    const file = fakeFile(scene());
    mount(file.backend);
    await drawn(2);
    await userEvent.click(page.getByRole(`button`, { name: `Add viewport` }));
    await drawn(3);
    const viewports = (): unknown =>
      (JSON.parse(file.saves.at(-1) ?? `{}`) as { viewports?: unknown })
        .viewports;
    await vi.waitFor(() =>
      expect(viewports()).toStrictEqual([
        { device: `desktop-1280x800` },
        { device: `iphone-14-pro` },
        { device: `desktop-1920x1080` }
      ])
    );
    // The new frame is selected, to choose its device.
    await expect
      .element(
        page.getByRole(`region`, { name: `Desktop 1920 × 1080 viewport` })
      )
      .toBeVisible();
    await userEvent.click(page.getByTestId(`frame-name`).nth(1));
    await userEvent.keyboard(`{Delete}`);
    await drawn(2);
    await vi.waitFor(() =>
      expect(viewports()).toStrictEqual([
        { device: `desktop-1280x800` },
        { device: `desktop-1920x1080` }
      ])
    );
  });

  it(`keeps the last viewport, since a scene with none has nothing to draw`, async () => {
    const file = fakeFile(scene({ width: 480 }));
    mount(file.backend);
    await drawn(1);
    await userEvent.click(page.getByTestId(`frame-name`));
    await expect
      .element(page.getByRole(`region`, { name: `Responsive viewport` }))
      .toBeVisible();
    await expect
      .element(page.getByRole(`button`, { name: /^Remove the/ }))
      .not.toBeInTheDocument();
    await userEvent.keyboard(`{Delete}`);
    await new Promise((resolve) => {
      setTimeout(resolve, 400);
    });
    expect(frames()).toHaveLength(1);
    expect(file.saves).toStrictEqual([]);
  });

  it(`keeps a moved frame where it was put across a reload, in the browser and never in the scene`, async () => {
    const file = fakeFile(scene());
    const unmount = mount(file.backend);
    await drawn(2);
    expect(gap()).toBe(64);
    // Selected by its name, the frame moves with the arrow keys, 10 canvas pixels a press with Shift.
    await userEvent.click(page.getByTestId(`frame-name`).nth(1));
    await userEvent.keyboard(`{Shift>}{ArrowRight}{ArrowRight}{/Shift}`);
    await vi.waitFor(() => expect(gap()).toBe(84));
    unmount();
    mount(file.backend, { keep: true });
    await drawn(2);
    expect(gap()).toBe(84);
    expect(file.saves).toStrictEqual([]);
  });

  it(`undoes Studio's own last edit on Ctrl+Z from the canvas, never a frame's move, which is not an edit of the scene`, async () => {
    const file = fakeFile(scene());
    mount(file.backend);
    await drawn(2);
    await userEvent.click(answer(0));
    await userEvent.fill(page.getByRole(`textbox`, { name: `Label` }), `Reply`);
    await vi.waitFor(() => expect(file.saves.at(-1)).toContain(`"Reply"`));
    await userEvent.click(page.getByTestId(`frame-name`).nth(1));
    await userEvent.keyboard(`{Shift>}{ArrowRight}{/Shift}`);
    const moved = frames()[1].getBoundingClientRect();
    await userEvent.keyboard(`{Control>}z{/Control}`);
    await vi.waitFor(() => expect(file.saves.at(-1)).toContain(`"Answer"`));
    expect(frames()[1].getBoundingClientRect()).toStrictEqual(moved);
  });
});

describe(`picking on the canvas`, () => {
  it(`highlights the component under the pointer in that frame, named as the Layers tree names it`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    await userEvent.hover(answer(0));
    const [desktop, phone] = frames();
    await vi.waitFor(() => {
      expect(highlight(desktop, `hover`)).toMatchObject({
        shown: true,
        label: `Button · Answer · Secondary`
      });
    });
    near(
      highlight(desktop, `hover`).element.getBoundingClientRect(),
      answer(0).element().getBoundingClientRect()
    );
    expect(highlight(phone, `hover`).shown).toBe(false);
    // Off the drawing, nothing is highlighted: the frame's name is not a component.
    await userEvent.hover(page.getByTestId(`frame-name`).first());
    await vi.waitFor(() =>
      expect(highlight(desktop, `hover`).shown).toBe(false)
    );
  });

  it(`shows the selection, not a second box, while the pointer rests on the selected component, and tells the two apart`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    await userEvent.click(answer(0));
    const [desktop] = frames();
    await vi.waitFor(() =>
      expect(highlight(desktop, `selected`).shown).toBe(true)
    );
    expect(highlight(desktop, `hover`).shown).toBe(false);
    const hover = getComputedStyle(highlight(desktop, `hover`).element);
    const selected = getComputedStyle(highlight(desktop, `selected`).element);
    expect(hover.borderTopStyle).not.toBe(selected.borderTopStyle);
  });

  it(`lays its highlights over the drawing without taking the pointer, so every press reaches the component under them`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    await userEvent.click(answer(0));
    const [desktop] = frames();
    await vi.waitFor(() =>
      expect(highlight(desktop, `selected`).shown).toBe(true)
    );
    for (const kind of [`hover`, `selected`] as const) {
      expect(
        getComputedStyle(highlight(desktop, kind).element).pointerEvents
      ).toBe(`none`);
    }
    // Selecting it brought its form into view, below the canvas in one column.
    answer(0).element().scrollIntoView({ block: `center` });
    const box = answer(0).element().getBoundingClientRect();
    const hit = document.elementFromPoint(
      box.left + box.width / 2,
      box.top + box.height / 2
    );
    expect(answer(0).element().contains(hit)).toBe(true);
  });

  it(`walks the tree with the arrow keys from the canvas: up to the parent, down to the first child, across to siblings, Escape to nothing`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    await userEvent.click(answer(0));
    await vi.waitFor(() =>
      expect(selectedLabels()[0]).toBe(`Button · Answer · Secondary`)
    );
    await userEvent.keyboard(`{ArrowUp}`);
    await vi.waitFor(() => expect(selectedLabels()[0]).toMatch(/^Action Row/));
    await userEvent.keyboard(`{ArrowLeft}`);
    await vi.waitFor(() =>
      expect(selectedLabels()[0]).toMatch(/^Text Display · Question 4/)
    );
    await userEvent.keyboard(`{ArrowRight}`);
    await vi.waitFor(() => expect(selectedLabels()[0]).toMatch(/^Action Row/));
    await userEvent.keyboard(`{ArrowDown}`);
    await vi.waitFor(() =>
      expect(selectedLabels()[0]).toBe(`Button · Answer · Secondary`)
    );
    // The tree and the form follow.
    await expect
      .element(page.getByRole(`textbox`, { name: `Label` }))
      .toHaveValue(`Answer`);
    await userEvent.keyboard(`{Escape}`);
    await vi.waitFor(() => expect(selectedLabels()).toStrictEqual([``, ``]));
  });

  it(`leaves the arrow keys to a field, so moving the caret never moves the selection`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    await userEvent.click(answer(0));
    await userEvent.click(page.getByRole(`textbox`, { name: `Label` }));
    await userEvent.keyboard(`{ArrowLeft}{ArrowUp}`);
    await new Promise((resolve) => {
      setTimeout(resolve, 200);
    });
    expect(selectedLabels()[0]).toBe(`Button · Answer · Secondary`);
  });
});

describe(`tldraw's watermark`, () => {
  it(`is on the canvas and seen, uncovered, in a narrow window, since tldraw's licence requires it without a key`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    await vi.waitFor(() => {
      const { element, onTop } = watermark();
      expect(element).toBeVisible();
      expect(onTop).toBe(true);
    });
  });

  it(`is on the canvas and seen, uncovered, in a wide window, beside the toolbar rather than under it`, async () => {
    await page.viewport(1440, 900);
    onTestFinished(async () => page.viewport(414, 896));
    mount(fakeFile(scene()).backend);
    await drawn(2);
    await vi.waitFor(() => {
      const { element, onTop } = watermark();
      expect(element).toBeVisible();
      expect(element.textContent).toBe(`Get a license for production`);
      expect(onTop).toBe(true);
    });
  });
});

describe(`the layout in a wide window`, () => {
  it(`gives the canvas the window's height however little the panels hold, so a small card is not drawn in a strip above empty space`, async () => {
    await page.viewport(1440, 900);
    onTestFinished(async () => page.viewport(414, 896));
    mount(fakeFile(scene()).backend);
    await drawn(2);
    const canvas = page
      .getByRole(`region`, { name: `Canvas` })
      .element()
      .getBoundingClientRect();
    const drawer = page
      .getByTestId(`issues-drawer`)
      .element()
      .getBoundingClientRect();
    // The drawer under the canvas ends at the window's bottom edge, and the canvas has what the top bar and the drawer leave: this scene's tree and form are a few rows, far shorter than the window.
    expect(Math.abs(drawer.bottom - window.innerHeight)).toBeLessThan(1);
    expect(canvas.height).toBeGreaterThan(400);
  });
});
