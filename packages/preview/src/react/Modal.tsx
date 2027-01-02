import {
  useCallback,
  useId,
  useMemo,
  useState,
  type ReactElement
} from "react";
import { ComponentType } from "@discordkit/client/components/types/ComponentType";
import { resolveAuthor } from "../format/resolve.js";
import type { ModalValue, SceneModal } from "../scene.js";
import { DefaultAvatar } from "./DefaultAvatar.js";
import { CloseIcon, WarningIcon } from "./icons.js";
import { Image } from "./Image.js";
import { useInspect } from "./Inspect.js";
import { ModalComponents } from "./ModalComponents.js";
import { ModalContext, type ModalState } from "./ModalContext.js";
import {
  defaultValues,
  modalOpenSelectAnchor,
  nextChosen,
  OpenSelectContext,
  OpenSelectControlsContext,
  type OpenSelectControls
} from "./OpenSelect.js";
import { sameStrings, usePlay, usePlayed } from "./PlayContext.js";
import { useSceneSettings } from "./SceneContext.js";
import styles from "./Modal.module.css";

/** The scene's own value for the field with this `customId`. */
const sceneValue = (
  values: Readonly<Record<string, ModalValue>> | undefined,
  customId: string
): ModalValue | undefined =>
  values !== undefined && Object.hasOwn(values, customId)
    ? values[customId]
    : undefined;

/** Whether two values a field can hold are the same. */
const sameValue = (
  a: ModalValue | undefined,
  b: ModalValue | undefined
): boolean =>
  Array.isArray(a) && Array.isArray(b) ? sameStrings(a, b) : Object.is(a, b);

export interface ModalProps {
  modal: SceneModal;
}

/**
 * A modal open over the channel: the dimmed chat behind it, and the dialog with the app's avatar and the modal's title, the client's warning that the form goes to the app, the modal's components, and Cancel and Submit. Drawn as it opens (empty, but for what the payload fills in), or with the scene's `values` filled in and, after `submitted`, the errors the client shows.
 */
export const Modal = ({ modal }: ModalProps): ReactElement => {
  const { context } = useSceneSettings();
  const author = resolveAuthor(modal.author, context);
  const titleId = useId();
  const inspect = useInspect(modal.payload);
  const play = usePlay();
  // After `titleId`, so the title's id is what it was before play existed.
  const popoutId = useId();
  const [played, setPlayed] = useState<
    Readonly<
      Record<string, { seed: ModalValue | undefined; value: ModalValue }>
    >
  >({});
  const sceneValues = modal.values;
  // What was put in while playing, for each field whose own value in the scene has not changed since.
  const playedValues = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(played)
          .filter(([customId, { seed }]) =>
            sameValue(seed, sceneValue(sceneValues, customId))
          )
          .map(([customId, { value }]) => [customId, value])
      ),
    [played, sceneValues]
  );
  const playing = play?.playing === true;
  const set = useCallback(
    (customId: string, value: ModalValue): void => {
      if (!playing) return;
      setPlayed((all) => ({
        ...all,
        [customId]: { seed: sceneValue(sceneValues, customId), value }
      }));
    },
    [playing, sceneValues]
  );
  // The string select open while playing, while the modal still has it. A scene cannot open a modal's select, so it starts closed.
  const [openKey, setOpenKey, openPlayed] = usePlayed<string | null>(null);
  const open =
    openKey !== null &&
    modal.payload.components.some(
      (component) =>
        component.type === ComponentType.Label &&
        component.component.type === ComponentType.StringSelect &&
        component.component.customId === openKey
    )
      ? openKey
      : null;
  const controls = useMemo(
    (): OpenSelectControls | null =>
      play === null
        ? null
        : {
            interactive: playing,
            popoutId,
            playedOpen: openPlayed && open !== null,
            toggle: (key) => {
              if (playing && typeof key === `string`) {
                setOpenKey(open === key ? null : key);
              }
            },
            close: () => {
              if (playing) setOpenKey(null);
            },
            // A modal's select is drawn with what was chosen as its defaults (`ModalSelect`), so there is nothing to add here.
            chosen: () => undefined,
            choose: (select, value) => {
              set(
                select.customId,
                nextChosen(select, defaultValues(select), value)
              );
            }
          },
    [play, playing, popoutId, openPlayed, open, setOpenKey, set]
  );
  const openSelect = useMemo(
    () =>
      open === null
        ? null
        : { target: open, anchorName: modalOpenSelectAnchor },
    [open]
  );
  const submitted = modal.submitted === true;
  const state = useMemo(
    (): ModalState => ({
      values: sceneValues,
      submitted,
      ...(play === null
        ? {}
        : { play: { interactive: playing, values: playedValues, set } })
    }),
    [sceneValues, submitted, play, playing, playedValues, set]
  );
  return (
    <div className={styles.layer}>
      <div className={styles.backdrop} />
      <dialog
        className={styles.modal}
        open
        aria-labelledby={titleId}
        {...inspect}
      >
        <div className={styles.header}>
          {author.avatar === undefined ? (
            <DefaultAvatar
              avatar={author.fallback}
              className={styles.appIcon}
            />
          ) : (
            <Image
              reference={author.avatar}
              alt=""
              className={styles.appIcon}
            />
          )}
          <h1 id={titleId} className={styles.title}>
            {modal.payload.title}
          </h1>
          <span className={styles.close}>
            <CloseIcon className={styles.closeIcon} />
          </span>
        </div>
        <div className={styles.body}>
          <div className={styles.notice}>
            <WarningIcon className={styles.noticeIcon} />
            <span className={styles.noticeText}>
              {`This form will be submitted to `}
              <strong className={styles.appName}>{author.name}</strong>
              {`. Do not share passwords or other sensitive information.`}
            </span>
          </div>
          <ModalContext value={state}>
            <OpenSelectControlsContext value={controls}>
              <OpenSelectContext value={openSelect}>
                <ModalComponents components={modal.payload.components} />
              </OpenSelectContext>
            </OpenSelectControlsContext>
          </ModalContext>
        </div>
        <div className={styles.footer}>
          <button type="button" className={`${styles.button} ${styles.cancel}`}>
            Cancel
          </button>
          <button type="button" className={`${styles.button} ${styles.submit}`}>
            Submit
          </button>
        </div>
      </dialog>
    </div>
  );
};
