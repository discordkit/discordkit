/**
 * The arguments every Chromium this package launches is started with: by `renderScene`, the `render` command and Studio's export.
 *
 * `--disable-lcd-text` (Chromium's `kDisableLCDText` switch) shades the edges of text in grey instead of with subpixel (LCD) anti-aliasing, which Chromium uses on Windows and which gives glyph edges red and blue fringes whose look depends on the platform and its display settings. Grey shading makes the same scene the same picture on more machines, so `diff` shows changes to the message rather than to the machine. It changes no text metrics and no layout, only how glyph edges are shaded.
 *
 * Kept in a module of its own so Studio's bridge can use it without loading the renderer.
 */
export const chromiumArgs: readonly string[] = [`--disable-lcd-text`];
