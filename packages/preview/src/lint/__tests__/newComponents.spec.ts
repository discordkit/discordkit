import { describe, expect, it } from "vite-plus/test";
import {
  discordCollapsible,
  discordColorPicker,
  discordOverflowMenu,
  newComponentScenes
} from "../../__tests__/newComponentFixtures.js";
import type { FindingCode, LintCode } from "../../findings.js";
import { lint } from "../index.js";

/**
 * Lint for the components Discord added on 2026-12-17. Each rule here is one the client's schemas do not enforce and Discord's component reference states, so a payload that passes lint is one Discord accepts; each case breaks exactly one rule, so a rule that stops firing fails its own case.
 */

const v2 = 32_768;
const text = (content: string) => ({ type: 10, content });
const button = (id: string) => ({
  type: 2,
  style: 2,
  label: id,
  custom_id: id
});
const action = (id: string, fields: Record<string, unknown> = {}) => ({
  type: 26,
  style: 1,
  label: id,
  custom_id: id,
  ...fields
});
const menu = (groups: unknown[], fields: Record<string, unknown> = {}) => ({
  type: 25,
  groups,
  ...fields
});
const item = (fields: Record<string, unknown> = {}) => ({
  label: `Notes`,
  components: [text(`x`)],
  ...fields
});
const message = (...components: unknown[]) => ({ flags: v2, components });
const row = (...children: unknown[]) => ({ type: 1, components: children });

const codes = (input: unknown): FindingCode[] =>
  lint(input).findings.map(({ code }) => code);

const finding = (input: unknown, code: LintCode) =>
  lint(input).findings.find((each) => each.code === code);

describe(`discord's own examples`, () => {
  it.each([
    [`the Collapsible`, discordCollapsible],
    [`the Overflow Menu, drawn open`, discordOverflowMenu],
    [`the Color Picker modal, with one colour picked`, discordColorPicker]
  ])(
    `find nothing wrong with %s, which the reference publishes`,
    (_, scene) => {
      const result = lint(scene);
      expect(result.findings).toStrictEqual([]);
      expect(result.valid).toBe(true);
    }
  );

  it.each(Object.entries(newComponentScenes))(
    `leave %s with nothing the renderer cannot draw`,
    (_, scene) => {
      expect(
        lint(scene).findings.filter((each) => each.severity === `error`)
      ).toStrictEqual([]);
    }
  );
});

describe(`collapsibles`, () => {
  it(`requires one to ten items`, () => {
    expect(codes(message({ type: 24, items: [] }))).toContain(
      `collapsible-item-count`
    );
    const eleven = Array.from({ length: 11 }, () => item());
    const found = finding(
      message({ type: 24, items: eleven }),
      `collapsible-item-count`
    );
    expect(found?.path).toStrictEqual([`components`, 0, `items`]);
    expect(found?.message).toMatch(/11 items.*1 to 10/s);
  });

  it(`requires a component in every item, since an open item with nothing in it is refused`, () => {
    const found = finding(
      message({ type: 24, items: [item({ components: [] })] }),
      `collapsible-item-empty`
    );
    expect(found?.path).toStrictEqual([
      `components`,
      0,
      `items`,
      0,
      `components`
    ]);
  });

  it(`holds the label and description to 1 to 100 characters`, () => {
    expect(
      finding(
        message({ type: 24, items: [item({ label: `l`.repeat(101) })] }),
        `collapsible-text-length`
      )?.path
    ).toStrictEqual([`components`, 0, `items`, 0, `label`]);
    expect(
      finding(
        message({ type: 24, items: [item({ description: `d`.repeat(101) })] }),
        `collapsible-text-length`
      )?.path
    ).toStrictEqual([`components`, 0, `items`, 0, `description`]);
    expect(
      codes(
        message({ type: 24, items: [item({ description: `d`.repeat(100) })] })
      )
    ).not.toContain(`collapsible-text-length`);
  });

  it(`counts the collapsible and what its items hold toward 40, but not the items themselves`, () => {
    // 1 collapsible + 10 items of 3 text displays = 31 components; the 10 items would make it 41 if they counted.
    const items = Array.from({ length: 10 }, () =>
      item({ components: [text(`a`), text(`b`), text(`c`)] })
    );
    const counts = lint(message({ type: 24, items })).counts.map(
      ({ summary }) => summary
    );
    expect(counts).toContain(`31 of 40 components`);
  });

  it(`does not take a collapsible inside another`, () => {
    const nested = message({
      type: 24,
      items: [item({ components: [{ type: 24, items: [item()] }] })]
    });
    expect(lint(nested).valid).toBe(false);
  });
});

describe(`overflow menus`, () => {
  it(`requires one to eight groups and at most eight actions across them`, () => {
    expect(codes(message(row(menu([]))))).toContain(`overflow-menu-item-count`);
    const nine = Array.from({ length: 9 }, (_, index) => action(String(index)));
    const found = finding(
      message(
        row(
          menu([
            { components: nine.slice(0, 5) },
            { components: nine.slice(5) }
          ])
        )
      ),
      `overflow-menu-item-count`
    );
    expect(found?.message).toMatch(/9 Menu Action Items/);
  });

  it(`requires an action in every group`, () => {
    expect(
      finding(
        message(row(menu([{ components: [] }]))),
        `overflow-menu-item-count`
      )?.path
    ).toStrictEqual([
      `components`,
      0,
      `components`,
      0,
      `groups`,
      0,
      `components`
    ]);
  });

  it(`counts an overflow menu with the buttons toward a row's five`, () => {
    const full = row(
      ...[`a`, `b`, `c`, `d`, `e`].map(button),
      menu([{ components: [action(`kick`)] }])
    );
    expect(finding(message(full), `action-row-size`)?.message).toMatch(
      /5 buttons and 1 overflow menu/
    );
    const fits = row(
      ...[`a`, `b`, `c`, `d`].map(button),
      menu([{ components: [action(`kick`)] }])
    );
    expect(codes(message(fits))).not.toContain(`action-row-size`);
  });

  it(`keeps a select menu off a row with an overflow menu`, () => {
    const mixed = row(menu([{ components: [action(`kick`)] }]), {
      type: 5,
      custom_id: `who`
    });
    expect(codes(message(mixed))).toContain(`action-row-mixed`);
  });

  it(`needs the Components V2 flag even in a message of action rows alone`, () => {
    const classic = {
      components: [row(button(`a`), menu([{ components: [action(`kick`)] }]))]
    };
    expect(finding(classic, `components-v2-flag-missing`)?.message).toMatch(
      /Overflow Menu/
    );
  });

  it(`holds a group's label to 1 to 80 characters`, () => {
    expect(
      codes(
        message(
          row(menu([{ label: `g`.repeat(81), components: [action(`a`)] }]))
        )
      )
    ).toContain(`menu-text-length`);
  });
});

/** A message holding one Menu Action Item, in a menu in a row. */
const inMenu = (entry: unknown) =>
  message(row(menu([{ components: [entry] }])));

describe(`menu action items`, () => {
  it(`ties the fields to the style, as a button's are`, () => {
    expect(
      finding(
        inMenu(action(`a`, { style: 3, url: `https://example.com` })),
        `menu-item-style-fields`
      )?.message
    ).toMatch(/Link Menu Action Item cannot have a `customId`/);
    expect(codes(inMenu({ type: 26, style: 2, label: `Ban` }))).toContain(
      `menu-item-style-fields`
    );
    expect(
      codes(
        inMenu({
          type: 26,
          style: 3,
          label: `Docs`,
          url: `https://example.com`
        })
      )
    ).not.toContain(`menu-item-style-fields`);
  });

  it(`holds the label to 80 characters and the description to 100`, () => {
    expect(
      finding(
        inMenu(action(`a`, { label: `l`.repeat(81) })),
        `menu-text-length`
      )?.path.at(-1)
    ).toBe(`label`);
    expect(
      finding(
        inMenu(action(`a`, { description: `d`.repeat(101) })),
        `menu-text-length`
      )?.path.at(-1)
    ).toBe(`description`);
  });

  it(`holds a link item's URL to 512 characters`, () => {
    const url = `https://example.com/${`a`.repeat(493)}`;
    expect(codes(inMenu({ type: 26, style: 3, label: `Docs`, url }))).toContain(
      `menu-item-url-length`
    );
  });

  it(`counts each action toward 40, but not the menu's groups`, () => {
    // 1 row + 1 menu + 8 actions = 10.
    const actions = Array.from({ length: 8 }, (_, index) =>
      action(String(index))
    );
    const counts = lint(
      message(
        row(
          menu([
            { components: actions.slice(0, 4) },
            { components: actions.slice(4) }
          ])
        )
      )
    ).counts.map(({ summary }) => summary);
    expect(counts).toContain(`10 of 40 components`);
  });
});

/** A message with a button and an overflow menu carrying `menuFields`, drawn with `openSelect`. */
const openScene = (
  openSelect: unknown,
  menuFields: Record<string, unknown>
) => ({
  messages: [
    {
      openSelect,
      payload: message(
        row(button(`go`), menu([{ components: [action(`kick`)] }], menuFields))
      )
    }
  ]
});

describe(`opening an overflow menu`, () => {
  it(`names the menu by its id`, () => {
    expect(codes(openScene(3, { id: 3 }))).not.toContain(`open-select-missing`);
  });

  it(`says when no overflow menu has the id`, () => {
    expect(
      finding(openScene(4, { id: 3 }), `open-select-missing`)?.message
    ).toMatch(/4/);
    // A menu without an id cannot be named at all.
    expect(codes(openScene(3, {}))).toContain(`open-select-missing`);
  });
});
