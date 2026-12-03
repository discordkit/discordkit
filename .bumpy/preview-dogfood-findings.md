---
---

Fixes the private `@discordkit/preview` package's mark for where a phone's first screen ends, which covered a row of the message under review: it is now a short mark at each side of the chat column, in the margins a message leaves empty, in rendered images and in Studio. The README now says what a relative attachment path is relative to, and that `render` reports every finding `lint` does. The browser the package launches now shades text edges in grey rather than with subpixel colour fringes, so a render on Windows no longer differs from one elsewhere in that way. Not published; no released package changes.
