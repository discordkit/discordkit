import type { ReactElement } from "react";
import type { Thumbnail as ThumbnailComponent } from "@discordkit/client/components/types/Thumbnail";
import { ThumbnailSize } from "@discordkit/client/components/types/ThumbnailSize";
import { Image } from "./Image.js";
import { useInspect } from "./Inspect.js";
import { SpoilerCover } from "./SpoilerCover.js";
import styles from "./Thumbnail.module.css";

export interface ThumbnailProps {
  component: ThumbnailComponent;
}

const sizeClasses: Record<ThumbnailSize, string> = {
  [ThumbnailSize.LargeResponsive]: styles.largeResponsive,
  [ThumbnailSize.Large]: styles.large,
  [ThumbnailSize.MediumResponsive]: styles.mediumResponsive,
  [ThumbnailSize.Medium]: styles.medium,
  [ThumbnailSize.Small]: styles.small
};

/** A Thumbnail, as a section's accessory: a square with rounded corners at its `size` (85px when large, the default; 60px medium; 40px small; a responsive size one step smaller on a phone), the picture cropped to fill it, its `description` as alt text, and the spoiler treatment when it is marked as one. A picture that is missing is drawn as the empty loading box. */
export const Thumbnail = ({ component }: ThumbnailProps): ReactElement => {
  const inspect = useInspect(component);
  const size = sizeClasses[component.size ?? ThumbnailSize.LargeResponsive];
  const image = (
    <div
      className={`${styles.thumbnail} ${size}`}
      {...(component.spoiler === true ? undefined : inspect)}
    >
      <Image
        reference={component.media.url}
        alt={component.description ?? ``}
        className={styles.image}
      />
    </div>
  );
  return component.spoiler === true ? (
    <SpoilerCover className={`${styles.cover} ${size}`} inspect={inspect}>
      {image}
    </SpoilerCover>
  ) : (
    image
  );
};
