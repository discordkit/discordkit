import { createContext, useContext } from "react";
import type { ModalValue } from "../scene.js";

/** What a modal's fields share while a play provider holds the modal. */
export interface ModalPlay {
  /** Whether the provider is playing. Off, what was put in is still drawn, but nothing changes it. */
  interactive: boolean;
  /** What has been put into the fields while playing, keyed by `customId`, where the scene's own value for the field is unchanged since. */
  values: Readonly<Record<string, ModalValue>>;
  /** Puts a value into the field with this `customId`. */
  set: (customId: string, value: ModalValue) => void;
}

/**
 * What every field in a modal reads about the modal it is in: what the scene says has been filled in, whether Submit has been pressed, which shows the errors, and, inside a play provider, what has been put in while playing. Internal: not exported from `@discordkit/preview/react`.
 */
export interface ModalState {
  values: Readonly<Record<string, ModalValue>> | undefined;
  submitted: boolean;
  /** Present only inside a play provider. */
  play?: ModalPlay;
}

export const ModalContext = createContext<ModalState>({
  values: undefined,
  submitted: false
});

export const useModalState = (): ModalState => useContext(ModalContext);

/** The title of the modal field a control is drawn in, which names the control for assistive technology while playing. Undefined outside a field. */
export const FieldTitleContext = createContext<string | undefined>(undefined);

export const useFieldTitle = (): string | undefined =>
  useContext(FieldTitleContext);
