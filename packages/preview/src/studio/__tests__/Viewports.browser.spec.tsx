import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import type { FileSnapshot, SaveResult } from "../../bridge/protocol.js";
import type { Backend } from "../backend/backend.js";
import "../global.css";
import { Studio } from "../Studio.js";

/**
 * Studio's preview in several viewports at once, each a frame on the canvas. What a person relies on: a scene is shown on a desktop window and a phone side by side without asking, a phone never passes for the iOS app, each viewport's device can be chosen from a searchable list with the keyboard, and the choice is saved into a scene file (and only there). The canvas itself (selecting, adding and removing frames, where they sit) is `Canvas.browser.spec.tsx`'s.
 */

const fakeFile = (initial: string): { backend: Backend; saves: string[] } => {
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

const mount = (backend: Backend): void => {
  // Every spec's file has the same path, so the canvas would open where the last spec left its camera and frames.
  localStorage.clear();
  // In one column the page scrolls (a selection brings its form into view), and each spec starts at the top, as a page does.
  window.scrollTo(0, 0);
  const host = document.createElement(`div`);
  document.body.append(host);
  const root = createRoot(host);
  onTestFinished(() => {
    root.unmount();
    host.remove();
  });
  flushSync(() => root.render(<Studio backend={backend} />));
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

/** Each frame's drawn scene, in order. */
const drawings = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>(
    `[data-testid="preview-viewport"] [data-discordkit-preview-scene]`
  )
];

const widths = (): string[] => drawings().map((root) => root.style.width);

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
  await vi.waitFor(() => expect(drawings()).toHaveLength(count));
  await settled();
};

/** Selects a frame as a person does on the canvas, by its name, and returns its properties in the Design tab. */
const selectFrame = async (name: string): Promise<HTMLElement> => {
  await userEvent.click(
    page.getByTestId(`frame-name`).getByText(name, { exact: true })
  );
  const properties = page.getByRole(`region`, { name: `${name} viewport` });
  await expect.element(properties).toBeVisible();
  const element = properties.element();
  if (!(element instanceof HTMLElement)) throw new TypeError(`No properties.`);
  return element;
};

/** The phone's frame, the second, as the canvas draws it now. */
const phoneFrame = (): Element | null =>
  document.querySelector(`[data-testid="frame"][data-frame-index="1"]`);

/** Where the preview asked for the emoji: its `src`, or, once a load that failed (nothing serves either address here) has turned it into the renderer's placeholder, the address the placeholder stands in for. */
const emojiSource = (): string | null | undefined => {
  const image = document.querySelector(
    `[data-testid="preview-viewport"] img[alt="🔥"]`
  );
  return (
    image?.getAttribute(`data-discordkit-preview-missing`) ??
    image?.getAttribute(`src`)
  );
};

describe(`the preview's viewports`, () => {
  it(`shows a scene that names none on a desktop window and the iPhone 14 Pro, the phone in the iOS layout, and says every part of a card made of observed parts was measured from the app`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    // A 1280-pixel window with the member list open leaves 732 pixels for the chat; the phone's chat is its screen.
    expect(widths()).toStrictEqual([`732px`, `393px`]);
    expect(
      drawings().map((root) => root.dataset.discordkitPreviewLayout)
    ).toStrictEqual([`desktop`, `ios`]);
    const phone = await selectFrame(`iPhone 14 Pro`);
    expect(phone.textContent).toMatch(
      /Every part of this message was drawn as measured from the iOS app\./
    );
    expect(phone.textContent).not.toMatch(/not the app/);
    const desktop = await selectFrame(`Laptop 1280 × 800`);
    expect(desktop.textContent).not.toMatch(/not the app|iOS app/);
  });

  it(`lists, in the phone's properties, exactly the parts of this scene nobody has seen in the iOS app, so the person knows what to check on a real phone`, async () => {
    mount(
      fakeFile(
        json({
          messages: [
            {
              payload: {
                ...card,
                components: [
                  ...card.components,
                  { type: 10, content: `-# small print` },
                  {
                    type: 1,
                    components: [
                      { type: 2, style: 4, label: `Quit`, custom_id: `q` }
                    ]
                  }
                ]
              }
            }
          ]
        })
      ).backend
    );
    await drawn(2);
    const phone = await selectFrame(`iPhone 14 Pro`);
    const report = phone.querySelector(`[data-testid="viewport-fidelity"]`);
    expect(report?.textContent).toBe(
      `Not yet seen in the iOS app, so drawn from desktop's design at the app's sizes: component outside a container, subtext, danger button. Check these on a real phone.`
    );
  });

  it(`keeps a scene's width as one free-width viewport`, async () => {
    mount(fakeFile(scene({ width: 480 })).backend);
    await drawn(1);
    expect(widths()).toStrictEqual([`480px`]);
    await expect
      .element(page.getByTestId(`frame-name`))
      .toHaveTextContent(`480 px`);
  });

  it(`chooses a device from a searchable list with the keyboard alone, and saves it into the scene file in place of its width`, async () => {
    const file = fakeFile(scene({ width: 480 }));
    mount(file.backend);
    await drawn(1);
    // The scene settings list the frames, which is the keyboard's way to one; its properties take the focus.
    page
      .getByRole(`list`, { name: `Viewports` })
      .getByRole(`button`, { name: `480 px` })
      .element()
      .focus();
    await userEvent.keyboard(`{Enter}`);
    await expect
      .element(page.getByRole(`heading`, { name: `Responsive viewport` }))
      .toHaveFocus();
    await userEvent.tab();
    await expect
      .element(page.getByRole(`button`, { name: /Device/ }))
      .toHaveFocus();
    await userEvent.keyboard(`{Enter}`);
    await expect
      .element(page.getByRole(`searchbox`, { name: `Search devices` }))
      .toHaveFocus();
    await userEvent.keyboard(`pixel 7`);
    await expect
      .element(page.getByRole(`option`, { name: /iPhone/ }))
      .not.toBeInTheDocument();
    await userEvent.keyboard(`{ArrowDown}{Enter}`);
    await vi.waitFor(() => expect(widths()).toStrictEqual([`412px`]));
    await vi.waitFor(() => expect(file.saves).toHaveLength(1));
    const saved = JSON.parse(file.saves[0]) as Record<string, unknown>;
    expect(saved.viewports).toStrictEqual([{ device: `pixel-7` }]);
    expect(saved).not.toHaveProperty(`width`);
  });

  it(`groups the devices by platform, with a free width first`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    await selectFrame(`Laptop 1280 × 800`);
    await userEvent.click(page.getByRole(`button`, { name: /Device/ }));
    const list = page.getByRole(`listbox`);
    await expect.element(list).toBeVisible();
    const options = list.getByRole(`option`).elements();
    expect(options[0]?.textContent).toMatch(/^Responsive/);
    await Promise.all(
      [`Desktop windows`, `iOS`, `Android`].map(async (group) =>
        expect.element(list.getByText(group, { exact: true })).toBeVisible()
      )
    );
    await userEvent.keyboard(`{Escape}`);
  });

  it(`sets a free width from a frame's properties, starting at the chat column the device had so nothing jumps`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    await selectFrame(`Laptop 1280 × 800`);
    await userEvent.click(page.getByRole(`button`, { name: /Device/ }));
    await userEvent.click(page.getByRole(`option`, { name: /^Responsive/ }));
    await vi.waitFor(() => expect(widths()).toStrictEqual([`732px`, `393px`]));
    const width = page.getByRole(`textbox`, { name: `Width (px)` });
    await userEvent.clear(width);
    await userEvent.type(width, `500{Enter}`);
    await vi.waitFor(() => expect(widths()).toStrictEqual([`500px`, `393px`]));
  });

  it(`starts frames in a row with their tops level, so they can be compared line by line`, async () => {
    mount(
      fakeFile(
        scene({
          messages: [
            {
              payload: {
                ...card,
                components: [...card.components, { type: 10, content: `-# x` }]
              }
            }
          ]
        })
      ).backend
    );
    await drawn(2);
    await vi.waitFor(() => {
      const boxes = [
        ...document.querySelectorAll(`[data-testid="preview-viewport"]`)
      ].map((element) => element.getBoundingClientRect());
      expect(boxes).toHaveLength(2);
      expect(Math.round(boxes[0].top)).toBe(Math.round(boxes[1].top));
      // Side by side, the first on the left, not overlapping.
      expect(boxes[0].right).toBeLessThan(boxes[1].left);
    });
  });

  it(`marks where the phone's first screen ends without covering anything drawn in the message, because a review tool must not hide what is being reviewed`, async () => {
    // Text at every height, so the screen ends across a line of the message.
    const rows = Array.from(
      { length: 40 },
      (_, row) => `Row ${String(row + 1)}: Nature's Prophet`
    ).join(`\n`);
    mount(
      fakeFile(
        scene({
          messages: [
            {
              payload: {
                ...card,
                components: [
                  { type: 17, components: [{ type: 10, content: rows }] }
                ]
              }
            }
          ]
        })
      ).backend
    );
    await drawn(2);
    await vi.waitFor(() =>
      expect(
        phoneFrame()?.querySelector<HTMLElement>(
          `[data-testid="viewport-fold"]`
        )?.hidden
      ).toBe(false)
    );
    const frame = phoneFrame();
    const marker = frame?.querySelector<HTMLElement>(
      `[data-testid="viewport-fold"]`
    );
    const drawing = frame?.querySelector(
      `[data-testid="preview-viewport"] [data-discordkit-preview-scene]`
    );
    if (!marker || !drawing) throw new Error(`The phone has no drawing.`);
    const column = drawing.getBoundingClientRect();
    // The canvas's camera scales the frame.
    const zoom = column.width / 393;
    // Everything the marker paints, and everything drawn inside a message: its avatar, header, text and components. The message's own row is left out, since it spans the margins either side.
    const marks = [marker, ...marker.querySelectorAll(`*`)]
      .map((element) => element.getBoundingClientRect())
      .filter((box) => box.width > 0 && box.height > 0);
    const content = [...drawing.children].flatMap((row) => [
      ...row.querySelectorAll(`*`)
    ]);
    const covered = marks.flatMap((mark) =>
      content
        .filter((element) => {
          const box = element.getBoundingClientRect();
          return (
            Math.min(mark.right, box.right) - Math.max(mark.left, box.left) >
              0 &&
            Math.min(mark.bottom, box.bottom) - Math.max(mark.top, box.top) > 0
          );
        })
        .map((element) => element.outerHTML.slice(0, 80))
    );
    expect(covered).toStrictEqual([]);
    // And it still marks the screen's end: at both sides of the column, 647 points down.
    expect(
      marks.some((mark) => Math.abs(mark.left - column.left) < 0.5 * zoom)
    ).toBe(true);
    expect(
      marks.some((mark) => Math.abs(column.right - mark.right) < 0.5 * zoom)
    ).toBe(true);
    for (const mark of marks) {
      expect((mark.top - column.top) / zoom).toBeCloseTo(647, 0);
    }
    // The words the marks do not carry are in the phone's properties.
    const phone = await selectFrame(`iPhone 14 Pro`);
    expect(phone.textContent).toMatch(
      /About 647 px of chat show on one screen \(approximate\)\. When the message is taller, marks at the sides of the drawing show where the screen ends\./
    );
  });

  it(`brings the form of a component clicked in a frame into view in a narrow window, where the form sits below the canvas`, async () => {
    // The default viewport here is a phone's, so Studio is in one column: canvas first, then the panels.
    expect(window.innerWidth).toBeLessThan(960);
    mount(fakeFile(scene()).backend);
    await drawn(2);
    await userEvent.click(
      page
        .getByTestId(`preview-viewport`)
        .first()
        .getByRole(`button`, { name: `Answer` })
    );
    const label = page.getByRole(`textbox`, { name: `Label` });
    await expect.element(label).toHaveValue(`Answer`);
    await vi.waitFor(() => {
      const box = label.element().getBoundingClientRect();
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
    });
  });

  const emojiScene = json({
    messages: [{ payload: { content: `Hot 🔥` } }],
    viewports: [{ width: 400 }]
  });

  it(`draws Unicode emoji from the bridge's cached copy when there is a bridge, so they do not wait on a CDN at every page load`, async () => {
    mount({
      ...fakeFile(emojiScene).backend,
      emojiUrl: (fileName) => `api/emoji/${fileName}`
    });
    await drawn(1);
    await vi.waitFor(() => expect(emojiSource()).toBe(`api/emoji/1f525.svg`));
  });

  it(`draws Unicode emoji from the CDN as written when there is no bridge to serve them`, async () => {
    mount(fakeFile(emojiScene).backend);
    await drawn(1);
    await vi.waitFor(() =>
      expect(emojiSource()).toMatch(
        /^https:\/\/cdn\.jsdelivr\.net\/gh\/jdecked\/twemoji@[\d.]+\/assets\/svg\/1f525\.svg$/
      )
    );
  });

  it(`names a frame's properties by their own heading, so two would not share an id`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    const region = await selectFrame(`iPhone 14 Pro`);
    const id = region.getAttribute(`aria-labelledby`);
    expect(id).not.toBe(`frame-heading`);
    expect(document.getElementById(id ?? ``)?.textContent).toBe(
      `iPhone 14 Pro viewport`
    );
  });
});
