<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/discordkit/discordkit/main/static/logo-dark.svg">
  <img alt="Discordkit" src="https://raw.githubusercontent.com/discordkit/discordkit/main/static/logo-light.svg">
</picture>

[![CI status][ci_badge]][ci]

Draw a Discord message the way the Discord web client does, without posting it.

</div>

---

`@discordkit/preview` turns a message payload into a PNG, so a coding agent (or you) can see what a bot's message will look like without a bot token, a test channel or a person sending screenshots back. It also lints the payload against Discord's limits, prints it as TypeScript, and compares two images. Every command can answer in JSON, so an agent can change a message, run one command, read the result, look at the image, and decide what to change next.

Previews follow the values in Discord's published stylesheet, but they **have not yet been calibrated against the live client**, so treat a render as a close preview, not a pixel-exact one. This package is **not affiliated with or endorsed by Discord**.

## 📦 Installation

```bash
npm install @discordkit/preview playwright
npx playwright install chromium
```

`playwright` is an optional peer dependency: only `render` (and `renderScene` / `render` in the Node API) needs it, to drive headless Chromium. `lint`, `codegen` and `diff` work without it. To use a Chrome or Edge that is already installed instead of downloading Playwright's Chromium, pass `--channel chrome` (or `--channel msedge`).

The package ships to npm only. It is not on JSR, which accepts only JavaScript and TypeScript modules, and this package ships a stylesheet.

## 🔧 The command line

```
discordkit-preview render  [input...]   Draw each input to a PNG (or HTML with --html)
discordkit-preview lint    [input...]   Check each input against Discord's schemas and limits
discordkit-preview codegen [input]      Print TypeScript source for an input
discordkit-preview diff    <a> <b>      Compare two PNGs and write a diff image
discordkit-preview devices              List the devices render --device can draw for
discordkit-preview studio  [file]       Open an editor on a scene file, with a live preview
```

An input is a JSON file holding any of: a whole scene (see [The scene](#-the-scene)), a message body as you would send it, an array of components, or one component. Keys can be Discord's `snake_case`, discordkit's `camelCase`, or a mix. With no input file, or `-`, a command reads standard input. `discordkit-preview <command> --help` lists every option.

### Exit status

| Status | Meaning                                                                                    |
| ------ | ------------------------------------------------------------------------------------------ |
| `0`    | It ran, and found nothing wrong (warnings allowed). For `diff`: the images match.          |
| `1`    | It ran, and an input has errors or could not be drawn. For `diff`: the images differ.      |
| `2`    | It could not run: bad arguments, an unreadable file, no browser, or the package not built. |

With `--json`, every command prints exactly one JSON document on standard output and nothing else there, including when it could not run (`{ "error": { "message": "…" } }`). Progress and diagnostics go to standard error. Every message says what happened, why, and what to do next.

### `render`

```bash
discordkit-preview render question.json --scale 2
```

```
question.json: wrote /path/to/question.png (1200x952, 0 errors, 0 warnings)
  fonts: Noto Sans JP (128, installed on this machine), Noto Sans (120), Microsoft YaHei (15, installed on this machine)
  note: Chinese, Japanese or Korean text in this scene was drawn with fonts installed on this machine (Noto Sans JP (128 glyphs), Microsoft YaHei (15 glyphs)), as the Discord client does, so the image shows what this machine draws, not what every viewer sees: under an English locale, Windows draws kanji in a Chinese-design font, while macOS is believed to draw them in Hiragino. To draw the same image on every machine, pin CJK text to the bundled Japanese-design Noto Sans JP: `--cjk noto-sans-jp` on the command line, or `cjk: "noto-sans-jp"` in the Node API.
```

The image is written beside its input unless you pass `--out <file>` (one input) or `--out-dir <dir>` (any number). Several inputs in one call share one browser, which is most of a single render's cost (about 3 seconds to launch, then a few hundred milliseconds a render):

```bash
discordkit-preview render open.json closed.json --out-dir renders --json
cat payload.json | discordkit-preview render --out preview.png
```

The image is written even when the message has errors, as long as it can be drawn, because seeing a broken message is often the point. A message holding a component the renderer does not support yet is not drawn: the result has a `component-unsupported` error finding that says so and what to remove, and no image.

With `--json`, the same render prints:

```json
{
  "results": [
    {
      "input": "question.json",
      "kind": "message",
      "valid": true,
      "output": "/path/to/question-pinned.png",
      "format": "png",
      "width": 1200,
      "height": 952,
      "findings": [],
      "counts": [
        {
          "metric": "components",
          "path": [],
          "used": 13,
          "limit": 40,
          "summary": "13 of 40 components"
        },
        {
          "metric": "textDisplayCharacters",
          "path": [],
          "used": 272,
          "limit": 4000,
          "summary": "272 of 4,000 text display characters"
        }
      ],
      "fonts": {
        "used": [
          { "family": "Noto Sans JP Thin", "system": false, "glyphs": 143 },
          { "family": "Noto Sans", "system": false, "glyphs": 120 }
        ],
        "machineDependent": false
      }
    }
  ]
}
```

(That one was rendered with `--cjk noto-sans-jp --out question-pinned.png`.) `output`, `width`, `height` and `fonts` are `null` when nothing could be drawn. `width` and `height` are in device pixels, so `--scale 2` doubles them.

The findings `render` reports include every finding [`lint`](#lint) reports for the same input, word for word, so you do not need to call both. `render` adds findings about the images it had to draw as placeholders (an attachment file it could not read, an image it could not fetch), and reports `component-unsupported` as an error rather than a warning, since a message holding one is not drawn.

| Option                                                | Does                                                                                                    |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `-o, --out <file>` / `--out-dir <dir>`                | Where to write. Default: beside each input file, or `preview.png` in the working directory for stdin.   |
| `--html`                                              | Write one self-contained HTML file instead of a PNG (see [HTML output](#-html-output)).                 |
| `--theme <light\|ash\|dark\|onyx>`                    | Discord's appearance setting. Replaces the scene's. Default `dark`.                                     |
| `--device <id>`                                       | Draw for this device; give it several times for several side by side (see [Devices](#devices)).         |
| `--member-list <open\|closed>`                        | Whether a desktop window's member list is open. Default `open`.                                         |
| `--width <px>`                                        | Width of the chat column in CSS pixels, with no device. Default 600.                                    |
| `--separate`                                          | Write one image per viewport instead of one side by side.                                               |
| `--frame <chat\|screen>`                              | A phone's whole screen, to lay over a screenshot, instead of its chat column (see [Devices](#devices)). |
| `--scale <n\|device>`                                 | Device pixels per CSS pixel, up to 4, or `device` for each device's own density. Default 1.             |
| `--now <iso>`, `--time-zone <iana>`, `--locale <tag>` | The viewer's clock, zone and Discord language. Defaults: a fixed instant, `UTC`, `en-US`.               |
| `--gg-sans <path>`, `--cjk <font>`                    | Font options (see [Fonts](#-fonts)).                                                                    |
| `--offline`, `--cache-dir <dir>`                      | Draw only images already in the asset cache; where that cache is.                                       |
| `--channel <name>`                                    | Drive an installed browser (`chrome`, `msedge`, …) instead of Playwright's Chromium.                    |

### Devices

A message can be drawn for a device instead of a bare width, and for several at once, side by side, the way a browser's device toolbar shows a page. A phone's chat fills its screen. A desktop window's chat column is the window less Discord's server rail (72px), channel list (196px), member list (264px, when open) and the message list's scrollbar (16px), as Discord's stylesheet sets them, so a 1280 × 800 window leaves 732 pixels for the chat.

**An iPhone is drawn as Discord's iOS app draws it**, which is not the desktop layout at a narrow width: a 68-point content column, 15-point text on 20-point lines, cards that fill the column, buttons with no minimum width, galleries of two to four pictures in one fixed box, an "ALT" badge on described pictures, 60-point thumbnails, and timestamp chips that wrap mid-phrase. These were measured from screenshots of the app on an iPhone 14 Pro, in the dark theme (§7b of the design record). Anything the screenshots never showed (a classic embed, subtext, a coloured button, a select, the light theme, and more) is drawn from the desktop design at the app's text sizes, and **each image says which parts of its message those are**, so you know what to check on a real phone. A card made only of measured parts carries no warning.

iPads ask for the same app layout and get it, since it is the same app, but nothing has been captured on an iPad, so every part of an iPad drawing is listed as unmeasured. **Android devices are drawn with the desktop web layout** at their width, not as the Android app draws it, and say so in their caption and their JSON (`"calibrated": false` and a `note`).

```bash
discordkit-preview render round.json --device desktop-1280x800 --device iphone-14-pro
```

This writes one image with both viewports side by side, each under a caption naming its device, size and layout. On the iPhone the caption also lists what in this message has not been seen in the app, or says that everything has, and short marks at both sides of the drawing show where the first screen of chat ends (about 647 points on an iPhone 14 Pro, measured from the iOS app; approximate on every phone) when the message is taller than that. `--separate` writes one image per viewport instead, named `round.desktop-1280x800.png` and `round.iphone-14-pro.png`. An iPhone drawn alone whose message holds only measured parts is drawn bare, with no caption: the image is the chat column. Drawn alone, the terminal says the same:

```
round.json: wrote /path/to/round.png (393x560, 0 errors, 0 warnings)
  iPhone 14 Pro · 393 × 852 · 3x
    Not yet seen in the iOS app, so drawn from desktop's design at the app's sizes: classic embed, subtext, emoji, danger button. Check these on a real phone.
    limit: Emoji are drawn as Twemoji, where the iOS app draws Apple's, which cannot be shipped: their shapes and colours differ, though their size and place do not.
    fits on one screen (about 647 px of chat show at once; approximate)
```

**Scale.** One image has one scale, `--scale` (default 1), whatever its viewports. A device drawn alone can use its own pixel density with `--scale device`, so an iPhone 14 Pro render is 1179 pixels wide, as a screenshot taken on one is. `--scale device` on one image of devices with different densities is refused, with a pointer to `--separate`.

**Laying a render over a screenshot.** `--frame screen` draws a phone's whole screen instead of its chat column: plain placeholder bands for the status bar, the channel header, the message box and the home indicator at the heights measured from the app, and the messages at the bottom of the chat, ending 31 points above the message box as they do at the end of a channel. With `--scale device` the image is exactly the size of a screenshot from the phone (1179 × 2556 on an iPhone 14 Pro), carries no caption, and lines up with a screenshot taken at the end of the channel, so `diff` compares the two directly:

```bash
discordkit-preview render round.json --device iphone-14-pro --scale device --frame screen --out round-phone.png
discordkit-preview diff round-phone.png screenshot-from-the-phone.png --tolerance 8
```

Between two such renders of one card, one with a button relabelled, `diff` finds only the button:

```
different: 6285 of 3013524 pixels (0.21%) in a 190x96 box at 686,1926
```

Against a real screenshot expect more: the placeholders are not the app's bars, text is drawn in Noto Sans rather than gg sans, and emoji as Twemoji. The diff image shows where the message itself differs; opening the two as layers in an image editor shows them overlaid.

**JSON.** Each result lists its viewports, with where each one is in the image so it can be cropped out (`box` is the caption and drawing, `drawing` the drawing alone, or the whole screen with `--frame screen`, both in image pixels), and findings and counts once, since they are about the message, not the view. Each viewport also has `unobserved`, the parts of this message it draws from rules nobody has checked on its platform, and `limits`. From the first command above, drawn alone, the phone's entry:

```json
{
  "key": "iphone-14-pro",
  "device": "iphone-14-pro",
  "name": "iPhone 14 Pro",
  "platform": "ios",
  "screen": { "width": 393, "height": 852 },
  "pixelRatio": 3,
  "memberList": null,
  "layout": "ios",
  "requestedLayout": "ios",
  "calibrated": true,
  "chatWidth": 393,
  "visibleChat": {
    "height": 647,
    "approximate": true,
    "basis": "Measured from a full-screen capture of the iOS app on this phone: the chat runs from under the channel header to the top of the message box."
  },
  "label": "iPhone 14 Pro · 393 × 852 · 3x",
  "note": null,
  "unobserved": [
    { "part": "embed", "name": "classic embed" },
    { "part": "subtext", "name": "subtext" },
    { "part": "emoji", "name": "emoji" },
    { "part": "dangerButton", "name": "danger button" }
  ],
  "limits": [
    "Emoji are drawn as Twemoji, where the iOS app draws Apple's, which cannot be shipped: their shapes and colours differ, though their size and place do not."
  ],
  "scale": 1,
  "output": "/path/to/round.png",
  "box": { "x": 0, "y": 0, "width": 393, "height": 559 },
  "drawing": { "x": 0, "y": 203, "width": 393, "height": 356 },
  "fitsOneScreen": true
}
```

A desktop window's `unobserved` is always empty, since the desktop layout is drawn from Discord's own stylesheet. Every part and the screenshots of the app that show it are listed in `parts`, exported from `@discordkit/preview/scene`, with `viewportFidelity(scene, viewport)` to compute the same report.

The entry also has `outputs`, every file written. With `--separate`, `output`, `width` and `height` are null and each viewport's `output` is its own file. Without `--device`, a render draws the scene's own `viewports` (see [The scene](#-the-scene)), or one 600-pixel column when it names none, exactly as before.

`discordkit-preview devices` lists every device (`--json` too), grouped by platform: iPhones from the SE to the 17 Pro Max with the iPhone 14 Pro among them, Android phones from the folded Galaxy Z Fold 5 to the Pixel 9 Pro XL, two iPads and a Galaxy Tab, and desktop windows from 1024 × 768 to 1920 × 1080. The iPhones' sizes, densities and safe areas come from Use Your Loaf's screen-size tables, the Android phones' and tablets' from Chrome DevTools' device list; the desktop window sizes are chosen, not measured. A device id that does not exist is refused with the closest matches.

### `lint`

```bash
discordkit-preview lint question.json card.json
```

```
question.json: valid (0 errors, 0 warnings)
  13 of 40 components
  272 of 4,000 text display characters
card.json: valid (0 errors, 2 warnings)
  warning subtext-missing-space  components[0].components[0].content
          The line "-#Small print" in a Text Display starts with `-#` but no space after it, so Discord shows the `-#` literally instead of drawing the line as small, muted subtext. Put a space after `-#`.
  warning attachment-missing  components[0].components[1].items[0].media.url
          `attachment://card.png` names a file the scene does not have: `context.attachments` has no entry called "card.png". […]
  3 of 40 components
  13 of 4,000 text display characters
```

Every finding is `{ code, severity, path, message }`, plus `asset` for one about an image. `path` points into the input as you wrote it, so a snake_case input gets snake_case paths. `severity` is `error` when Discord would refuse the message or the preview cannot draw it, and `warning` when it would send but probably not look or behave as intended. The counts show how much of each limit is used, whether or not it is broken. A modal is linted against Discord's limits for modals too: its title, its one to five components, labels and descriptions, a text input's lengths, the options of radio and checkbox groups, `min_values` against `required`, file types, and which components may sit where. With `--json`: `{ "results": [{ "input", "kind", "valid", "findings", "counts" }] }`.

### `codegen`

```bash
discordkit-preview codegen question.json
```

```ts
import {
  ButtonStyle,
  ComponentType,
  MessageFlag,
  type MessagesCallbackData
} from "@discordkit/client";

export const message: MessagesCallbackData = {
  flags: MessageFlag.IS_COMPONENTS_V2,
  components: [
    {
      type: ComponentType.Container,
      accentColor: 0x2f4b6e,
      components: [
        {
          type: ComponentType.TextDisplay,
          content: `**もんだい4** · 18 / 24 · ends <t:1795604745:R> · 3 answered`
        },
        // …
```

`--shape components|embeds|message|modal` picks what to declare and `--name` names the constant. A modal, or a scene's modal after its messages, is declared as a `ModalCallbackData`. Findings go to standard error, so the source can be redirected to a file. With `--json`: `{ "input", "kind", "valid", "source", "findings" }`.

### `diff`

```bash
discordkit-preview diff question.png question-pinned.png
```

```
different: 5076 of 1142400 pixels (0.44%) in a 879x579 box at 178,131
  diff image: /path/to/question.diff.png
```

With `--json`:

```json
{
  "a": { "path": "/path/to/question.png", "width": 1200, "height": 952 },
  "b": { "path": "/path/to/question-pinned.png", "width": 1200, "height": 952 },
  "identical": false,
  "sameSize": true,
  "differentPixels": 5076,
  "totalPixels": 1142400,
  "ratio": 0.004443277310924369,
  "box": { "x": 178, "y": 131, "width": 879, "height": 579 },
  "tolerance": 0,
  "output": "/path/to/question.diff.png"
}
```

The images are compared pixel by pixel, aligned at their top-left corners, after multiplying each colour by its alpha (so fully transparent pixels always match). Images of different sizes are compared over the larger size, and every pixel only one image has counts as different. The diff image is the first image faded to light grey with every differing pixel in red. `--out <file>` names it; by default it is written beside the first image as `<name>.diff.png`.

`--tolerance <0-255>` is how far apart two pixels' colour channels may be and still match. It defaults to `0`, because this package draws the same input to the same bytes, so any difference between two of its renders is a real change. Raise it (8 is a reasonable start) when one image comes from another tool that may round colours differently.

Any PNG works, not only this package's renders: a screenshot of the Discord client taken by another tool is read the same way. The reader handles every PNG colour type and bit depth, palettes, transparency and interlacing, with Node's own zlib and no browser. It compares the stored colour values and ignores embedded colour profiles.

### `studio`

```bash
discordkit-preview studio question.json
```

```
Studio is editing /path/to/question.json
  http://127.0.0.1:5480/3f9a…e1/

  Edits in the browser are written to the file, and changes to the file appear in the browser.
  The address carries a secret for this run. Anyone with it can change the file, so do not share it.
  Press Ctrl+C to stop.
```

Studio is an editor for one file that you and a coding agent can work in at the same time. It shows the message drawn by the same components `render` uses, once for each of the scene's viewports on a canvas you can pan and zoom, `lint`'s findings and counts in a drawer under it, and the TypeScript `codegen` prints and the file's JSON in an editable pane. Its layout is a design tool's: the Layers and Surroundings tabs on the left, the canvas in the middle, and on the right the Design tab, which shows what is selected, and the Code tab. The agent edits the file and runs `render` as usual; you keep Studio open on the same file, see each change within a second, and make your own, which the agent then sees in the file.

- **Editing with the tree and forms.** The Layers tab shows the message as a tree of its components, each with a summary of what it holds, and the Design tab a form for the selected one: text displays (a text area for their markdown), containers (accent colour, spoiler), sections and their accessory, thumbnails, media galleries and their pictures, files, separators, every button style with the fields that style takes, the five select menus with their options or default values, and for a classic message its text and embeds, fields included. A scene's modal is a row of its own after the messages (_Add_ offers one in a scene file, as "Modal, over the channel"), with its Labels and the fields they hold under it; its form sets the title, the id and whether to show the errors after Submit, a Label's form sets its text and swaps its field for another kind, and each field (text input, the five selects, file upload, radio group, checkbox group, checkbox) has a form, findings included. The add menu offers inside a modal only what Discord allows there, and what has been typed in (`modal.values`) is edited in the JSON pane. The message's own form switches it between classic and Components V2 (saying first what the switch removes), sets the flags worth setting when sending, and in a scene file its author. Click a component in any viewport on the canvas to select it.
- **Adding and arranging.** _Add_ offers only what Discord allows where the selected component is: inside it, or after it in its parent, with the reason when something cannot go there (a sixth button in a row, a select beside buttons). Duplicate, move up and down, and remove are beside it, and on the focused row as Ctrl+D, Alt+↑ and Alt+↓, and Delete. A duplicate keeps its `customId`, so the duplicate is reported at once on the copy's field.
- **Findings where they belong.** A finding shows under the field it is about, a component with findings anywhere beneath it is marked in the tree, and choosing a finding in the issues drawer under the canvas selects its component and puts the cursor in its field.
- **Starting points.** An empty scene (`{ "messages": [] }`, or an empty file) offers an empty Components V2 message, a classic message with an embed, Inbou's question and Tome's reveal from the package's fixtures, and a message whose button opens a modal, rather than a blank page.
- **The canvas.** Each of the scene's viewports is a frame on the canvas, drawn at its real size: as wide as that device's chat column and as tall as the messages. The scene names them; with none, they are a 1280 × 800 desktop window and an iPhone 14 Pro, and with only a `width`, one frame of that width. Frames start in a row with their tops level; drag a frame by its name to move it. Where you put them and where the canvas is scrolled and zoomed are kept in the browser for each file, never in the scene. Scroll or use the hand tool (or hold Space) to pan, Ctrl+scroll or pinch to zoom, and the zoom menu offers zoom in, zoom out, _Zoom to fit_ and _Zoom to 100%_. _Viewport_ in the canvas toolbar adds a frame to the scene.
- **Selecting on the canvas.** Pointing at a component in a frame outlines it, with a label naming it as the Layers tab does ("Collapsible Item · Balance"); clicking selects it, which selects its row in the tree, shows its form, and outlines it in every frame. With a component selected and the canvas focused, ↑ selects its parent, ↓ its first child, ← and → its siblings, and Escape clears the selection. Clicking a frame's name selects the frame, and clicking the empty canvas selects nothing.
- **Playing a frame.** A frame is a still picture, where a click picks a component, until you press Play (▶) at the right end of its name's row, as with a code layer in Figma. Then what it draws behaves as Discord does: collapsible items open and close, overflow menus and string selects open and close and show what was chosen, spoilers are revealed, and a modal's text inputs, checkboxes, radio groups and selects take input. A playing frame says _Playing_ beside its name and is outlined; clicks in it pick nothing and never move the frame, and keys typed in it (Delete, the arrows, Escape, Space, Ctrl+Z) are the frame's alone, though the wheel still pans and zooms the canvas. Each frame plays on its own, and any number can play at once. Press Play again (■) to stop: the frame keeps what it reached and clicks pick again. Reset (↺) returns it to what the scene describes, playing on if it was playing. The Design tab of a selected frame has the same Play and Reset; from the keyboard, Tab from a frame's Play moves into what it draws and Shift+Tab comes back out. Nothing played is written to the file, the undo history or the browser's storage, and a reload starts every frame still; links in a frame are never followed.
- **What the Design tab shows.** For a component, its form. For a frame, its device chooser, like the device list in a browser's device toolbar: grouped by platform, searchable by typing, with "Responsive" (a free width, with a width field) first, and for a desktop window a member-list switch; then the device's caption, its limits, and _Remove the viewport_ (also Delete with the frame selected; a scene keeps at least one). An iPhone's frame is drawn with the iOS app's layout and its Design tab says which parts of this message have not been seen in the app (or, in green, that every part has), updating as you edit; an Android device's says it is the web layout and not the app. A phone's frame marks where its first screen of chat ends when the message reaches it. With nothing selected, the scene's settings.
- **Scene settings.** Discord theme, locale, time zone, the scene's clock, revealing spoilers, expanding every collapsible, and which String Select or Overflow Menu (one with an `id`) is drawn open, shared by every viewport, in the Design tab when nothing is selected. In a scene file they and the viewports are scene fields, so they are saved to it (choosing viewports replaces a `width` the file had); a file holding only a message payload or components has no place for them, so they stay in Studio and the scene settings say so, with _Convert to a scene…_ beside them.
- **Several messages.** A scene's messages are rows of the tree like its components: _Add_ offers a new Components V2 or classic message after the selected one (sent by the same author), and Duplicate, move up and down, and Remove work on a whole message as on a component. Duplicating a message and changing the copy is the quick way to show "before and after". Each message's form sets its author, kind, flags, time, and whether it is drawn edited or ephemeral, and the tree says which is which ("Message 2 · Components V2 · Inbou · edited"). With more than one message, findings and limits are grouped by message.
- **Making a payload a scene.** A file that holds a bare payload, components or one component has room for none of that. _Convert to a scene…_ (in the message's form, the scene settings and the Surroundings tab) says what it will do, then rewrites the file as `{ "messages": [{ "payload": … }] }` with its keys spelled as before, and saves the preview settings chosen in Studio into it. Undo takes it back.
- **Surroundings.** The Surroundings tab edits the users, roles, channels and custom emoji that authors and mentions resolve to, and the files `attachment://` names. Each entry says where it is used, each place a link to its field, and one nothing uses is marked _Unused_ with a button to remove it. What the scene uses but does not describe (a mention drawn as `@unknown-user`, a picture drawn as a placeholder) is listed at the top of the tab, under the field that uses it, and in the findings, each with the one action that starts its entry with the id or file name filled in: _Define user 1311…_, _Name the file chart.png_. Ids are kept exactly as typed, however long. For a file, the tab asks the studio command whether it can serve it and says so at once: its type and size with a thumbnail, or why not (no such file, not an image).
- **Undo and redo.** _Undo_ and _Redo_ (Ctrl+Z, and Ctrl+Shift+Z or Ctrl+Y, anywhere in Studio, text fields included, except inside a playing frame, where a modal's text input undoes its own typing) move through one history of your own edits (forms, tree, JSON pane, scene settings, viewports, surroundings) and the changes that arrived from the file, in the order they were shown. A burst of typing in one field is one step. _History_ lists the steps, yours and the file's, newest first. Undo takes back the latest step whoever made it, so after an agent's change it takes back that change, never your older edit behind it; the button names it ("Undo Change on disk"), and from the keyboard the first Ctrl+Z only says which change the next one would undo. What undo writes is saved on top of the version of the file Studio last saw, so a change on disk it has not seen yet refuses the write and becomes a conflict: an undo can never overwrite a change you have not seen. A new change of either kind drops what was undone. Because of this, removing a component or a message asks for no confirmation, and in a conflict _Load the file_ is a step undo can take back.
- **Exporting a PNG.** _Export PNG_ draws the file as it is saved, with the same renderer as `render`, for the viewports on screen, and offers the image to save; for the same file and viewports it is pixel for pixel what `discordkit-preview render --device …` writes. The first export launches a browser (a few seconds), later ones reuse it. Without the studio command (a draft in the browser), or on a machine with no browser for the renderer to drive, the dialog says so and what to install instead of offering a button that fails. For a bare payload, the theme, clock, zone and locale chosen in Studio are sent as `render`'s options would be; revealed spoilers and an open select are not, since `render` has no option for them.
- **Emoji.** Unicode emoji in the preview come from the studio command, which serves Twemoji from the same disk cache `render` uses, fetching each emoji once; they draw at once on later loads, offline, and as `render` draws them. A draft opened without the studio command loads them from the CDN.
- **Editing the JSON.** The preview and findings follow as you type. The text is written to the file once it parses, in exactly the form you typed. While it does not parse, nothing is written, the preview keeps the last version that did, and the pane says what is wrong and on which line and column.
- **Saving keeps the file's shape and formatting.** A change made in a form goes back in the file's own shape and key style: a snake_case component array stays a snake_case component array, keys keep their spelling, and line endings are kept. Only the text of what changed is rewritten, so a hand-formatted file keeps its layout (a row of buttons kept one to a line stays that way) and a one-word edit is a one-line diff; new values are written in the style of their neighbours. A form change that leaves the content as it was writes nothing. A cleared optional field is removed from the file, never left as an empty string or `null`.
- **When the file and you disagree.** A change to the file from elsewhere replaces the pane's text when nothing in it is unsaved. When you have unsaved text (half-typed JSON, or a form edit not yet written, since writes wait for a pause in typing), Studio keeps it, stops saving, shows the file's new version in the preview and the forms, pauses the forms, and asks: _Load the file_ (a step undo can take back), or _Overwrite the file with mine_. A write is always based on the version it was edited from, and the server refuses it if the file has changed since, so an agent's change is never overwritten by a tab that had not seen it.
- **Keyboard and screen readers.** Every action is a control reachable from the keyboard; the tree's shortcuts are announced with it. When an edit, an undo or a change from the file takes away the field that had focus, focus moves to the selected row of the tree (or the open tab's first control) rather than to the page. What an undo did, and what the next one would do, is announced in the status line.

It listens on 127.0.0.1 only, at an address with a secret that changes every run; requests without the secret, or with another site's `Host` or `Origin`, are refused. It reads and writes only the file it was given (it will not create one), and serves images the scene lists in `context.attachments`, read-only, and Twemoji images from the renderer's cache. The PNG export draws only the version of the file the page last saw, one at a time, at most 20 a minute and for at most 60 seconds each (a drawing that runs over is stopped by closing its browser), reads only what `render` reads for that file, and writes nothing but the renderer's asset cache.

| Option                 | Does                                                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `--port <n>`           | Port to listen on. Default: 5480 if free, otherwise any free port. A fixed default keeps the page's origin, and so a stored draft, stable. |
| `--open` / `--no-open` | Open the address in your browser, or not. Default: open when run in a terminal; not when the output is piped or `--json` is given.         |
| `--json`               | Print `{ "url", "port", "file", "opened" }` on standard output once ready.                                                                 |
| `--channel <name>`     | The installed browser the PNG export drives (`chrome`, `msedge`, …), as for `render`. Default: Playwright's Chromium.                      |

Studio's canvas is [tldraw](https://tldraw.dev), which is not MIT licensed like the rest of this package: its licence, in full in `TLDRAW_LICENSE.md` in this package, lets you use it free in development, which is how Studio runs, on your own machine. Anyone using Studio beyond that needs a tldraw licence of their own, given to Studio in the `TLDRAW_LICENSE_KEY` environment variable when it starts; the key is handed to the page each run and never saved or built into Studio. Without a key the canvas shows tldraw's watermark.

It runs until you stop it with Ctrl+C, then exits with status 0; it exits with 2 if it cannot start. With no file, Studio keeps a draft in the browser's storage, with import and export; the built app in `dist/studio` works the same way when served from anywhere else.

## 🧩 The Node API

The command line is a thin layer over these, so anything it does a test or script can do directly:

```ts
import { writeFile } from "node:fs/promises";
import { diffImages, render } from "@discordkit/preview/node";

const { valid, findings, counts, image } = await render(payload, {
  scale: 2,
  cjk: `noto-sans-jp`
});
if (image) await writeFile(`preview.png`, image.png);
```

| Import                         | What                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@discordkit/preview/node`     | `render(input, options)`: what the `render` command runs per input; reads any input, lints it and draws it, with one findings list; `viewports`, `separate` and `scale: "device"` do what the command's options do. `renderScene(scene, options)`: draws an already normalised scene. `diffImages(a, b, { tolerance })`: the `diff` command. |
| `@discordkit/preview/lint`     | `lint(input)`: findings, counts and `valid`, with no browser.                                                                                                                                                                                                                                                                                |
| `@discordkit/preview/codegen`  | `codegen(input, { shape, name })`: TypeScript source.                                                                                                                                                                                                                                                                                        |
| `@discordkit/preview/scene`    | `readScene(input)`: any input as a normalised camelCase scene, with intake findings. `devices`, `layouts` and `resolveViewport(viewport)`: the device registry and what a viewport draws. `parts` and `viewportFidelity(scene, viewport)`: which parts of a scene a viewport draws unobserved.                                               |
| `@discordkit/preview/markdown` | `parseMarkdown(source, context)`: Discord-flavoured markdown to a typed AST.                                                                                                                                                                                                                                                                 |
| `@discordkit/preview/react`    | `<Scene>` and the components it draws with, for showing a preview in your own React app (import `@discordkit/preview/react/styles.css` too), and `<PlayProvider>` to make a scene respond to the pointer and keyboard (below).                                                                                                               |

`scene`, `lint`, `codegen` and `markdown` use no Node built-ins, React or Playwright, so they run anywhere. Pass a `browser` you launched yourself to `render` or `renderScene` to reuse it across renders; it must be Chromium.

### Playing a scene in React

A `<Scene>` is a picture: what is open or revealed comes from the scene. Wrap it in `<PlayProvider>` and it behaves as Discord does instead: a collapsible item opens and closes, an overflow menu and a string select open from their control and close on a choice, on Escape or on a press elsewhere in the scene, a string select shows what was chosen, a spoiler is revealed, and a modal's text inputs, checkboxes, checkbox and radio groups and string selects take input. Each is reachable by Tab and works with Enter, Space and the arrow keys. Buttons, link buttons included, do nothing and never navigate. Only states a scene can already describe are reached, so nothing is drawn that the renderer has not drawn before.

```tsx
import {
  PlayProvider,
  Scene,
  type SceneProps
} from "@discordkit/preview/react";

const Frame = ({
  scene,
  playing,
  resets
}: {
  scene: SceneProps;
  playing: boolean;
  resets: number;
}) => (
  // A new `key` returns the frame to the scene's starting state.
  <PlayProvider key={resets} playing={playing}>
    <Scene {...scene} />
  </PlayProvider>
);
```

- **The scene is the starting state.** `expanded`, `expandCollapsibles`, `openSelect`, `revealSpoilers` and `modal.values` seed each provider, and nothing played is written back to the scene.
- **`playing`** (default `true`) turns play on and off. Off, the scene keeps whatever state it reached and ignores the pointer and the keyboard, so your app can use clicks on it for something else.
- **Reset** by giving the provider a new `key`, which is React's own way to start a component's state over.
- **When the scene changes**, what was played is kept where it still names something that exists (an option still in the select, a select or menu still in the message) and where the scene has not changed the very field that seeded it; the rest is dropped and the scene's own state shows. Collapsible items and spoilers, which have no id, are matched by their place in the message.
- **Each provider holds its own state**, so several frames of the same scene in one page play independently, and a press in one frame never closes a list in another. Without a provider, `<Scene>` draws exactly what it always drew.

## 🎬 The scene

A bare payload is enough to draw one message from an app called "App". A scene adds what a payload does not carry: who sent each message, what mentions and custom emoji resolve to, local files for `attachment://` images, and the viewer's clock, zone, language, theme and devices.

```json
{
  "messages": [
    {
      "author": "1311000000000000001",
      "payload": {
        "flags": 32768,
        "components": [
          {
            "type": 10,
            "content": "<@&1311000000000000201> Question 4 is open."
          }
        ]
      }
    },
    {
      "author": "1311000000000000001",
      "edited": true,
      "payload": {
        "flags": 32768,
        "components": [{ "type": 10, "content": "-# Question 4 has closed." }]
      }
    }
  ],
  "context": {
    "users": {
      "1311000000000000001": {
        "name": "Inbou",
        "bot": true,
        "avatar": "attachment://inbou.png"
      }
    },
    "roles": {
      "1311000000000000201": { "name": "Students", "color": 3447003 }
    },
    "attachments": { "inbou.png": { "path": "./assets/inbou.png" } }
  },
  "now": "2026-11-25T11:05:00Z",
  "timeZone": "Asia/Tokyo",
  "locale": "en-US",
  "theme": "dark",
  "viewports": [{ "device": "desktop-1280x800" }, { "device": "iphone-14-pro" }]
}
```

`context.attachments` gives each file name an `attachment://` reference uses the file on disk to draw it from. A relative `path` is resolved against the working directory, not the folder the scene file is in: the directory `render` or `studio` was started in, or `process.cwd()` for the Node API. So `./assets/inbou.png` above is found only when the command runs in the folder that holds `assets`; give an absolute path for a scene drawn from anywhere.

`viewports` names the views the scene is meant to be checked in, which Studio shows and `render` draws side by side: a device (`{ "device": "iphone-14-pro" }`; a desktop window can add `"memberList": false`) or a free width (`{ "width": 600 }`). `width` alone still means one column of that width; with `viewports` it is unused, and lint says so. A device the registry does not have is a `viewport-device-unknown` error naming the closest matches.

To see a String Select's options, give its message `"openSelect"` with the select's `custom_id`: the select is drawn open, with every option's emoji, label and description listed under it and the ones marked `default` selected, hanging over whatever is below as the client's list does, and the image grows to fit it. To see an Overflow Menu's actions, give `"openSelect"` the menu's `id` as a number (an overflow menu has no `custom_id`, so it needs an `id` to be named): its groups are drawn in a menu 8px below its button. Only these can be drawn open, since the other selects list members, roles or channels the client fetches; lint reports an `openSelect` that names anything else. A collapsible item holding what `openSelect` names is drawn open with it.

A Collapsible's items are drawn open or closed as the message first shows them, by each item's `expanded`. `"expandCollapsibles": true` draws every item open, to review what a reader can open, as `"revealSpoilers": true` draws every spoiler revealed. A Color Picker is drawn closed, showing its colour from the modal's `values` (the RGB integer) or its `default`. A File component's size comes from its `size` (Discord's responses carry one) or from its file's entry in `context.attachments`, as `"size": <bytes>`; with neither, only the name is drawn.

A scene can also hold the modal a bot opens, under `"modal"`, drawn over the messages: `{ "payload": <the modal's data>, "author": <user id>, "values": { "<custom_id>": … }, "submitted": true }`. The payload is what a bot passes as `data` with a `MODAL` interaction response (`custom_id`, `title`, and components: Labels around a text input, a select, a file upload, a radio group, a checkbox group, a checkbox or a color picker, and Text Displays). `author` is the app the form is submitted to, whose avatar and name the modal shows. Without `values` the modal is drawn as it opens; `values` fills fields in by their `custom_id` (the text typed, a radio's chosen value, an array for a select's choices, a checkbox group's ticks or an upload's file names, `true` for a ticked checkbox, the chosen colour's RGB integer for a color picker), and `submitted` draws the client's error under every required field left empty and every text shorter than its `min_length`. A bare modal (the `data` alone, in snake_case or camelCase) is read as a scene of that modal over an empty channel, and `render`, `lint`, `codegen` and `diff` take it as they take a message.

Messages stack top to bottom as they would in a channel, so a card before and after an edit can be shown in one image. Every field but `messages` is optional, and the clock defaults to a fixed instant, so a scene renders the same on any day. Images named by URL (avatars, custom emoji, Unicode emoji as Twemoji) are fetched once and kept in a disk cache, and the browser itself never touches the network, so the same scene gives byte-identical PNG and HTML. An image that cannot be had is drawn as a placeholder and reported as a finding.

## 🔤 Fonts

Discord's own font, gg sans, cannot be redistributed, so text is drawn with the bundled Noto Sans, which is Discord's own first fallback. Line breaks can then fall differently from the real client. Its vertical metrics are set to gg sans's, measured from the client, so lines and the boxes behind timestamps and mentions are as tall as the client draws them.

Code is drawn with Source Code Pro where it is installed and with the machine's own monospace font otherwise (gg mono cannot be redistributed either), so inline code's box is not the client's size. It does not change the height of the line it is on.

**Bring your own gg sans.** If you have gg sans, point `--gg-sans` (Node: `ggSans`) at a font file or a directory of them (`.ttf`, `.otf`, `.woff` or `.woff2`). Each file's weight and style are read from the file itself, so hashed file names are fine. The renderer then declares gg sans from those files and draws with it; without the option it never uses a gg sans installed on the machine, so an image does not depend on whether one is. Nothing about gg sans is shipped or downloaded.

**CJK pinning.** By default, Japanese, Chinese and Korean text falls back to the fonts installed on the machine, through the font stack Discord uses for the scene's locale, as it does in the real client. That makes the image depend on the machine. It matters most for a bot whose audience is not on the developer's platform: under an English locale, Windows draws kana in a Japanese font and kanji in a Chinese-design one (Microsoft YaHei), while macOS is believed to draw both in Hiragino. A render on Windows then shows kanji its users will never see.

`--cjk noto-sans-jp` (Node: `cjk: "noto-sans-jp"`) pins CJK text to the bundled Noto Sans JP, a Japanese-design font, so the image is the same on every machine and in CI, and its glyph shapes are closer to what macOS draws. Only the slices of the font the text uses are loaded. Korean Hangul is not in it, so Korean still falls back to the machine. To see what one particular machine does, leave it unpinned.

Every render reports which fonts drew the text (`fonts.used`: the family name inside each font file, whether it is installed on this machine, and how many glyphs it drew). When CJK text is left unpinned, or any text was drawn with an installed font, `fonts.machineDependent` is true and `fonts.note` says which fonts and what to do. This is information about the image, not a problem with the message, so it is reported beside the findings rather than as one. The bundled Noto Sans JP names itself "Noto Sans JP Thin", after its default instance; it is a variable font and draws every weight.

## 📄 HTML output

`render --html` (Node: `html: true`) writes one file that opens anywhere: the markup, the stylesheet, and the fonts and images it uses inlined as `data:` URLs, with no scripts and no network requests. Spoilers reveal on click without JavaScript. Only the font files the text actually uses are inlined, so the Inbou question card above is about 280 KB with CJK pinned. Without `--cjk noto-sans-jp`, CJK text in the file uses the viewer's own fonts.

## 🚧 Not supported yet

- **Components**: every component a message or a modal can hold is drawn, each where Discord allows it. A modal's component in a message (or a message's in a modal) gets an error naming where it belongs, and no image. Polls, reactions, replies, threads and forwarded messages are not drawn.
- **Modals**: no modal has been captured on either client. On desktop the dialog's size, colours, borders, the text input and the controls come from Discord's stylesheet, and the text sizes and the space between fields from the screenshots in Discord's own component reference; what the client decides in JavaScript is a choice: the backdrop's darkness, the errors' wording after Submit, the counter counting down, a paragraph growing with its text, and the upload's limit line (written without the size, which depends on the person's upload limit). The modal is centred in the chat column the scene draws, where Discord centres it in the whole window. On iOS the modal is drawn as a sheet from the bottom with the desktop design inside it, and every image says each part of it is unobserved.
- **Selects**: only a String Select can be drawn open. The closed control's fill and border, and the text sizes in it and in the open list, are inferred, and the open list shows every option where the client's scrolls.
- **Components added on 2026-12-17** (Collapsible, Overflow Menu, Menu Action Item, Color Picker, and the Thumbnail's `size`): drawn from Discord's stylesheet and the four pictures in Discord's component reference, all desktop and dark; none has been seen on a real client by this package, and none on iOS, where each is drawn with desktop's design and listed as unobserved. Their states are fixed: an item is open or closed by its `expanded`, an overflow menu is closed unless `openSelect` names it, and a color picker is always closed (its picker is not drawn). A responsive thumbnail size is drawn at its larger step on desktop and its smaller one in the iOS layout; Discord switches by the space the message has, at a width that is not known. An empty optional color picker, a collapsible item's description, and an action's emoji and description are drawn as inferred, not seen.
- **Calibration**: values come from Discord's stylesheet, checked against screenshots of the real desktop client in the dark theme. Layout Discord decides in JavaScript is calibrated where a screenshot showed it (galleries of one, two and four pictures, the header's time for a message sent today, where "(edited)" sits on a Components V2 message) and inferred elsewhere: galleries of three and of five or more on desktop, a pair of large or differently shaped pictures, the header's time for an older message, embed text sizes, relative-timestamp wording, file sizes' wording. The light, ash and onyx themes have not been checked against the client.
- **Mobile**: the iOS layout was measured from 14 screenshots of the app on one iPhone 14 Pro, all in the dark theme and all of one bot's Components V2 cards; each image lists what in its message those screenshots did not show. Sizes on other iPhones are the 14 Pro's applied at their width, unmeasured. iPads draw the same layout with everything marked unmeasured. Android devices are drawn with the web client's layout at their width, not as the Android app draws them, and say so. Emoji are Twemoji where the iOS app draws Apple's. With Noto Sans, wider than gg sans, a long name in an iPhone message header is cut with an ellipsis where the app would fit it. Where a phone's first screen of chat ends was measured once, on an iPhone 14 Pro; for other iPhones it is worked out from their safe areas, and for Android and tablets it is an estimate. The desktop channel list is drawn at its default width; people can drag theirs wider.
- **Markdown**: no syntax highlighting in code blocks.
- **Lint**: misspelled keys pass silently, because the client schemas drop unknown keys; character counts use Unicode code points, and whether Discord counts UTF-16 units instead is unverified.
- **Studio**: no dragging rows in the tree, and no moving a component into a different parent; no form for the SKUs a Premium button names (the JSON pane is the way); the undo history lasts as long as the page and is not kept across a reload; and a bare payload's revealed spoilers, expanded collapsibles and open select are not carried into a PNG export, which draws only what `render`'s options can say.

## 🥂 License

[MIT][license] © [Drake Costa][personal-website]. Third-party material (Twemoji graphics, adapted code, and tldraw, which Studio's canvas is built on and which is not MIT licensed; its licence is [TLDRAW_LICENSE.md](./TLDRAW_LICENSE.md)) is listed in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md). Noto Sans and Noto Sans JP are installed from their fontsource packages under the SIL Open Font License.

[ci_badge]: https://github.com/discordkit/discordkit/actions/workflows/ci.yml/badge.svg
[ci]: https://github.com/discordkit/discordkit/actions/workflows/ci.yml
[license]: https://github.com/discordkit/discordkit/blob/main/LICENSE.md
[personal-website]: https://saeris.gg
