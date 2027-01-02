import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ChangeEvent,
  type KeyboardEvent
} from "react";

/**
 * Whether the scene is inside a `<PlayProvider>`, and whether that provider is playing. Without a provider the answer is `null`, every component draws exactly what the scene describes, and nothing it draws responds to the pointer: the markup is what it was before play existed.
 *
 * Internal: `PlayProvider` is the public way in.
 */
export interface Play {
  /** Whether what is drawn takes the pointer and the keyboard now. Off, the tree keeps whatever state it reached and ignores them. */
  playing: boolean;
}

export const PlayContext = createContext<Play | null>(null);

/** The enclosing play provider's state, or null when there is none. */
export const usePlay = (): Play | null => useContext(PlayContext);

/** Whether the enclosing play provider is playing. False without a provider. */
export const usePlaying = (): boolean =>
  useContext(PlayContext)?.playing === true;

/** Props that make a drawn element act as a button: reachable by Tab, activated by a click, Enter or Space. */
export interface Activation {
  tabIndex: 0;
  onClick: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

/** The props that let a drawn element be activated while playing: a click, or Enter or Space when it has focus. */
export const activation = (onActivate: () => void): Activation => ({
  tabIndex: 0,
  onClick: onActivate,
  onKeyDown: (event) => {
    if (event.key === `Enter` || event.key === ` `) {
      event.preventDefault();
      onActivate();
    }
  }
});

/**
 * State a person changes while playing, over the value the scene seeds it with. What was played is kept until the scene's own value for it changes: an edit elsewhere in the scene keeps it, and a change to the very field that seeded it (an agent setting `openSelect`, a person ticking `expanded` in a form) shows what the scene now says.
 *
 * Without a provider nothing ever sets it, so the value is always the seed.
 */
export const usePlayed = <T>(
  seed: T,
  same: (a: T, b: T) => boolean = Object.is
): [value: T, set: (value: T) => void, isPlayed: boolean] => {
  const [played, setPlayed] = useState<{ seed: T; value: T } | undefined>();
  const isPlayed = played !== undefined && same(played.seed, seed);
  const set = useCallback(
    (next: T): void => {
      setPlayed({ seed, value: next });
    },
    [seed]
  );
  return [isPlayed ? played.value : seed, set, isPlayed];
};

/** Whether two lists of strings hold the same strings in the same order. */
export const sameStrings = (
  a: readonly string[] | undefined,
  b: readonly string[] | undefined
): boolean =>
  a === b ||
  (a !== undefined &&
    b !== undefined &&
    a.length === b.length &&
    a.every((item, index) => item === b[index]));

/** What a spoiler that is not playing does with a click or a key: nothing. */
const noop = (): void => undefined;

/** The props of a spoiler's hidden checkbox. */
type SpoilerToggle =
  | { defaultChecked: boolean }
  | {
      checked: boolean;
      tabIndex?: -1;
      onChange: (event: ChangeEvent<HTMLInputElement>) => void;
      onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
    };

/**
 * The props of a spoiler's hidden checkbox (a text spoiler, a spoilered gallery item, container, thumbnail or file).
 *
 * Without a provider it is left to the browser, as it always was: checked when the scene reveals spoilers, and toggled by a click with no script. Inside a provider it is controlled, so each spoiler keeps its own state per provider: playing, a click, Space or Enter reveals it, and only it, and a revealed spoiler stays revealed, as in Discord; not playing, it ignores the pointer and is out of the tab order.
 */
export const useSpoilerToggle = (revealSpoilers: boolean): SpoilerToggle => {
  const play = usePlay();
  const [revealed, reveal] = usePlayed(revealSpoilers);
  if (play === null) return { defaultChecked: revealSpoilers };
  if (!play.playing) {
    return { checked: revealed, tabIndex: -1, onChange: noop, onKeyDown: noop };
  }
  return {
    checked: revealed,
    onChange: () => {
      reveal(true);
    },
    onKeyDown: (event) => {
      if (event.key === `Enter`) {
        event.preventDefault();
        reveal(true);
      }
    }
  };
};
