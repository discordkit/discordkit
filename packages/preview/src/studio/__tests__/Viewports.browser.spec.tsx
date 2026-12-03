import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import type { FileSnapshot, SaveResult } from "../../bridge/protocol.js";
import type { Backend } from "../backend/backend.js";
import "../global.css";
import { Studio } from "../Studio.js";

/**
 * Studio's preview in several viewports at once. What a person relies on: a scene is shown on a desktop window and a phone side by side without asking, a phone never passes for the iOS app, each viewport's device can be chosen from a searchable list with the keyboard, the choice is saved into a scene file (and only there), and a selection made in one viewport shows in all of them.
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

/** Each viewport's drawn scene, in order. */
const drawings = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>(
    `[data-testid="preview-viewport"] [data-discordkit-preview-scene]`
  )
];

const widths = (): string[] => drawings().map((root) => root.style.width);

const drawn = async (count: number): Promise<void> => {
  await vi.waitFor(() => expect(drawings()).toHaveLength(count));
};
const text = (name: string): string =>
  page.getByRole(`region`, { name }).element().textContent;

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
  it(`shows a scene that names none on a desktop window and the iPhone 14 Pro side by side, the phone in the iOS layout, and says every part of a card made of observed parts was measured from the app`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    // A 1280-pixel window with the member list open leaves 732 pixels for the chat; the phone's chat is its screen.
    expect(widths()).toStrictEqual([`732px`, `393px`]);
    expect(
      drawings().map((root) => root.dataset.discordkitPreviewLayout)
    ).toStrictEqual([`desktop`, `ios`]);
    expect(text(`iPhone 14 Pro viewport`)).toMatch(
      /Every part of this message was drawn as measured from the iOS app\./
    );
    expect(text(`iPhone 14 Pro viewport`)).not.toMatch(/not the app/);
    expect(text(`Laptop 1280 × 800 viewport`)).not.toMatch(
      /not the app|iOS app/
    );
  });

  it(`lists, over the phone, exactly the parts of this scene nobody has seen in the iOS app, so the person knows what to check on a real phone`, async () => {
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
    const phone = page
      .getByRole(`region`, { name: `iPhone 14 Pro viewport` })
      .element();
    const report = phone.querySelector(`[data-testid="viewport-fidelity"]`);
    expect(report?.textContent).toBe(
      `Not yet seen in the iOS app, so drawn from desktop's design at the app's sizes: component outside a container, subtext, danger button. Check these on a real phone.`
    );
  });

  it(`keeps a scene's width as one free-width viewport`, async () => {
    mount(fakeFile(scene({ width: 480 })).backend);
    await drawn(1);
    expect(widths()).toStrictEqual([`480px`]);
  });

  it(`chooses a device from a searchable list with the keyboard alone, and saves it into the scene file in place of its width`, async () => {
    const file = fakeFile(scene({ width: 480 }));
    mount(file.backend);
    await drawn(1);
    page
      .getByRole(`button`, { name: /Device/ })
      .element()
      .focus();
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
    await userEvent.click(page.getByRole(`button`, { name: /Device/ }).first());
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

  it(`adds and removes viewports, and sets a free width`, async () => {
    const file = fakeFile(scene());
    mount(file.backend);
    await drawn(2);
    await userEvent.click(page.getByRole(`button`, { name: `New viewport` }));
    await drawn(3);
    await userEvent.click(
      page.getByRole(`button`, { name: `Remove the iPhone 14 Pro viewport` })
    );
    await drawn(2);
    await vi.waitFor(() => {
      const saved = JSON.parse(file.saves.at(-1) ?? `{}`) as {
        viewports?: { device?: string }[];
      };
      expect(saved.viewports?.map((viewport) => viewport.device)).toStrictEqual(
        [`desktop-1280x800`, `desktop-1920x1080`]
      );
    });
    // The last viewport cannot be removed: there would be nothing to draw.
    await userEvent.click(
      page.getByRole(`button`, {
        name: `Remove the Desktop 1920 × 1080 viewport`
      })
    );
    await drawn(1);
    await expect
      .element(page.getByRole(`button`, { name: /^Remove the/ }))
      .not.toBeInTheDocument();
    await userEvent.click(page.getByRole(`button`, { name: /Device/ }));
    await userEvent.click(page.getByRole(`option`, { name: /^Responsive/ }));
    // Switching to a free width starts at the chat column the device had, so nothing jumps.
    await vi.waitFor(() => expect(widths()).toStrictEqual([`732px`]));
    const width = page.getByRole(`textbox`, { name: `Width (px)` });
    await userEvent.clear(width);
    await userEvent.type(width, `500{Enter}`);
    await vi.waitFor(() => expect(widths()).toStrictEqual([`500px`]));
  });

  it(`selects a component clicked in any viewport and outlines it in every one`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    const phoneButton = page
      .getByTestId(`preview-viewport`)
      .nth(1)
      .getByRole(`button`, { name: `Answer` });
    await userEvent.click(phoneButton);
    await expect
      .element(page.getByRole(`textbox`, { name: `Label` }))
      .toHaveValue(`Answer`);
    // Each viewport's outline sits over its own drawing of the button, at that viewport's zoom.
    await vi.waitFor(() => {
      const panels = [
        ...document.querySelectorAll(`[data-testid="preview-viewport"]`)
      ];
      const outlines = [
        ...document.querySelectorAll(`[data-testid="selection-outline"]`)
      ];
      expect(outlines).toHaveLength(panels.length);
      panels.forEach((panel, index) => {
        const button = [...panel.querySelectorAll(`button`)].find(
          (element) => element.textContent === `Answer`
        );
        const target = button?.getBoundingClientRect();
        const outline = outlines[index];
        expect(outline.hasAttribute(`hidden`)).toBe(false);
        const box = outline.getBoundingClientRect();
        expect(Math.abs(box.left - (target?.left ?? -99))).toBeLessThan(1);
        expect(Math.abs(box.top - (target?.top ?? -99))).toBeLessThan(1);
        expect(Math.abs(box.width - (target?.width ?? -99))).toBeLessThan(1);
      });
    });
  });

  it(`starts drawings side by side at the same height, though the phone carries a report the desktop window does not, so they can be compared line by line`, async () => {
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
    // Wide enough for both side by side; in a narrower window the phone wraps to a row of its own.
    await page.viewport(1440, 900);
    onTestFinished(async () => page.viewport(414, 896));
    await drawn(2);
    await expect
      .element(page.getByTestId(`viewport-fidelity`))
      .toBeInTheDocument();
    await vi.waitFor(() => {
      const tops = [
        ...document.querySelectorAll(`[data-testid="preview-viewport"]`)
      ].map((element) => Math.round(element.getBoundingClientRect().top));
      expect(tops).toHaveLength(2);
      expect(tops[0]).toBe(tops[1]);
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
    const phone = page
      .getByRole(`region`, { name: `iPhone 14 Pro viewport` })
      .element();
    const marker = phone.querySelector<HTMLElement>(
      `[data-testid="viewport-fold"]`
    );
    await vi.waitFor(() => expect(marker?.hidden).toBe(false));
    const drawing = phone.querySelector(
      `[data-testid="preview-viewport"] [data-discordkit-preview-scene]`
    );
    if (!marker || !drawing) throw new Error(`The phone has no drawing.`);
    const column = drawing.getBoundingClientRect();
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
    expect(marks.some((mark) => Math.abs(mark.left - column.left) < 0.5)).toBe(
      true
    );
    expect(
      marks.some((mark) => Math.abs(column.right - mark.right) < 0.5)
    ).toBe(true);
    for (const mark of marks) {
      expect((mark.top - column.top) / zoom).toBeCloseTo(647, 0);
    }
    // The words the marks no longer carry are above the drawing.
    expect(phone.textContent).toMatch(
      /About 647 px of chat show on one screen \(approximate\)\. When the message is taller, marks at the sides of the drawing show where the screen ends\./
    );
  });

  it(`brings the form of a component clicked in the preview into view in a narrow window, where the form sits below the preview`, async () => {
    // The default viewport here is a phone's, so Studio is in one column: preview first, then the tree and the form.
    expect(window.innerWidth).toBeLessThan(820);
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

  it(`names the pane by its own heading, so two panes would not share an id`, async () => {
    mount(fakeFile(scene()).backend);
    await drawn(2);
    const region = page.getByRole(`region`, { name: `Preview` }).element();
    const id = region.getAttribute(`aria-labelledby`);
    expect(id).not.toBe(`preview-heading`);
    expect(document.getElementById(id ?? ``)?.textContent).toBe(`Preview`);
  });
});
