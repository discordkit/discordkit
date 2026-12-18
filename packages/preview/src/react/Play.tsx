import { useMemo, type ReactElement, type ReactNode } from "react";
import { PlayContext } from "./PlayContext.js";

export interface PlayProviderProps {
  /** Whether the scene takes the pointer and the keyboard. Defaults to true. Off, it keeps showing whatever state it reached and ignores them, so a tool can use clicks on it for something else. */
  playing?: boolean;
  children: ReactNode;
}

/**
 * Makes the `<Scene>` inside it behave as Discord does: a collapsible item opens and closes, an overflow menu and a string select open and close, a string select shows what was chosen, a spoiler is revealed, and a modal's text inputs, checkboxes, radio and checkbox groups and string selects take input. Only states the scene can already describe are reached, so nothing is drawn that a scene could not draw.
 *
 * The scene's own fields (`expanded`, `expandCollapsibles`, `openSelect`, `revealSpoilers`, `modal.values`) are the starting state, and nothing played is written back to the scene. Each provider holds its own state, so several providers of the same scene in one document play independently. When the scene changes, what was played is kept where it still names something that exists and where the scene has not changed the field that seeded it; the rest is dropped. To return to the scene's starting state, give the provider a new `key`.
 *
 * Without a provider, `<Scene>` draws exactly what it always drew.
 */
export const PlayProvider = ({
  playing = true,
  children
}: PlayProviderProps): ReactElement => {
  const play = useMemo(() => ({ playing }), [playing]);
  return <PlayContext value={play}>{children}</PlayContext>;
};
