---
---

Stops Studio's file bridge in the private `@discordkit/preview` package announcing a file it caught empty in the middle of another program's save, which showed the browser two changes for one save and left Studio's undo unable to take the save back in one step. Not published; no released package changes.
