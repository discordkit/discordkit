import { fileURLToPath } from "node:url";
import { defineConfig } from "vite-plus";

/**
 * Studio, the package's second build output: a static site in `dist/studio` that `discordkit-preview studio` serves. `vp pack` builds the library beside it from `vite.config.ts` and leaves `src/studio` out.
 *
 * Everything Studio runs in the browser (React, react-aria-components, react-hook-form, tldraw for the canvas, the preview itself) is bundled here, which is why those are dev dependencies: someone importing only the library subpaths never installs them.
 */
export default defineConfig({
  root: fileURLToPath(new URL(`src/studio`, import.meta.url)),
  // Relative asset URLs: the bridge serves the site under a secret path prefix, and a copy can be opened from any other host.
  base: `./`,
  // Studio reads nothing from the environment at build time. tldraw looks for a licence key in `import.meta.env.VITE_TLDRAW_LICENSE_KEY` and similar, which Vite would bake into the published bundle from whoever builds it; with a prefix nothing sets, none is. A key is handed to the page when `studio` starts instead (`TLDRAW_LICENSE_KEY`, see src/cli/studio.ts).
  envPrefix: `DISCORDKIT_STUDIO_BUILD_`,
  build: {
    outDir: fileURLToPath(new URL(`dist/studio`, import.meta.url)),
    emptyOutDir: true,
    target: `es2022`,
    // No source maps in the published package; the source is in the repository.
    sourcemap: false,
    // One chunk is right for an app served from the loopback interface: about 2.1 MB (630 kB gzipped), about half of it tldraw's editor and the rest React, react-aria-components and the client's schemas that lint validates with.
    chunkSizeWarningLimit: 2400,
    rolldownOptions: {
      // tldraw's dependencies start their modules with `"use client"`, which means nothing in a single-page app bundle; rolldown would warn about each one.
      checks: { moduleLevelDirective: false },
      treeshake: {
        // Studio uses tldraw's editor, its select and hand tools and nothing of its UI, but neither `tldraw` nor the rich-text and menu packages its UI is built on mark themselves free of side effects, so importing one tool kept all of them (about 1.8 MB). Their modules only define things, so unused ones may go. `@tldraw/editor`, where the canvas, the licence check and the watermark live, keeps the default and is bundled whole.
        moduleSideEffects: [
          {
            test: /[\\/]node_modules[\\/](?:tldraw[\\/]dist-esm[\\/]lib|@tiptap|prosemirror-|@radix-ui|radix-ui)/,
            sideEffects: false
          }
        ]
      }
    }
  }
});
