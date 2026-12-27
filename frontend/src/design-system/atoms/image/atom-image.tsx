import type { ReactElement } from "react";
import { Button } from "react-aria-components";
import { button, fits, image } from "./atom-image.css.ts";
import type { ImageFitRole } from "./roles/image-fit-role.ts";

/**
 * A picture that fills its box, cropped (cover, the default) or whole
 * (contain). alt describes it for assistive technology; an empty alt
 * marks a decorative picture whose meaning stands next to it. With
 * onPress the picture is a button that alt names, such as one that opens
 * a photo large; with isTabStop false, Tab skips it, such as in a grid
 * whose arrow keys move between the pictures. isPressed makes the button
 * a toggle that is on or off, such as one that selects a photo. isCurrent
 * tells assistive technology that the picture is the one open beside it,
 * such as in a record panel. It loads
 * only when it comes near the screen.
 */
export function AtomImage(props: {
  src: string;
  alt: string;
  fit?: ImageFitRole;
  onPress?: () => void;
  isTabStop?: boolean;
  isPressed?: boolean;
  isCurrent?: boolean;
}): ReactElement {
  const picture = (
    <img
      className={`${image} ${fits[props.fit ?? "cover"]}`}
      src={props.src}
      alt={props.onPress === undefined ? props.alt : ""}
      loading="lazy"
      decoding="async"
    />
  );
  return props.onPress === undefined ? (
    picture
  ) : (
    <Button
      className={button}
      aria-label={props.alt}
      onPress={props.onPress}
      excludeFromTabOrder={props.isTabStop === false}
      aria-pressed={props.isPressed}
      aria-current={props.isCurrent === true ? "true" : undefined}
    >
      {picture}
    </Button>
  );
}
