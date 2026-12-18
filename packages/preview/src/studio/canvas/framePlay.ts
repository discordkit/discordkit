/**
 * Whether a frame is playing, and how many times it has been reset: what the frame's `<PlayProvider>` is given (`playing`, and the reset count as its `key`).
 *
 * A frame with no entry has never been played, or was reset while stopped, and is drawn with no provider at all, so a still, unplayed frame is exactly what `render` draws. Play state is Studio's alone and transient: it is never written to the scene, to the undo history or to the browser's storage, so a reload starts every frame still.
 */
export interface FramePlay {
  playing: boolean;
  resets: number;
}

/** The attribute on a frame's drawing while it plays. */
export const playingAttribute = `data-frame-playing`;

/** Whether an event's target is inside a playing frame's drawing, where the pointer and the keys belong to what the frame draws and not to the canvas or to Studio's shortcuts. */
export const isInPlayingFrame = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(`[${playingAttribute}]`) !== null;

/** Each frame's play state, by its viewport's index. */
export type FramePlays = ReadonlyMap<number, FramePlay>;

/** Play pressed on the frame at `index`: a still frame plays, from wherever it was stopped; a playing one stops and keeps what it reached. */
export const togglePlay = (plays: FramePlays, index: number): FramePlays => {
  const next = new Map(plays);
  const current = plays.get(index);
  next.set(index, {
    playing: current?.playing !== true,
    resets: current?.resets ?? 0
  });
  return next;
};

/** Reset pressed on the frame at `index`: back to what the scene describes. A playing frame keeps playing, under a new provider; a stopped one is drawn with no provider again. */
export const resetPlay = (plays: FramePlays, index: number): FramePlays => {
  const current = plays.get(index);
  if (current === undefined) return plays;
  const next = new Map(plays);
  if (current.playing) {
    next.set(index, { ...current, resets: current.resets + 1 });
  } else {
    next.delete(index);
  }
  return next;
};

/**
 * Forgets the play state of every frame from `index` on. Frames are kept by their viewport's index, so when a viewport is removed the frames after it draw the viewports that followed it; what was played in them belonged to other viewports, so they start still. Also used to drop the state of frames whose viewports are gone.
 */
export const forgetFrom = (plays: FramePlays, index: number): FramePlays => {
  if (![...plays.keys()].some((at) => at >= index)) return plays;
  return new Map([...plays].filter(([at]) => at < index));
};
