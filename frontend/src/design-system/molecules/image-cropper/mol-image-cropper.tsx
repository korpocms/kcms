import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import {
  AtomImageCrop,
  type ImageCrop,
  MAX_ZOOM,
  zoomedCrop,
} from "../../atoms/image-crop/atom-image-crop.tsx";
import { AtomSlider } from "../../atoms/slider/atom-slider.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { frame, zoom } from "./mol-image-cropper.css.ts";

/** How far the zoom buttons zoom in or out. */
const ZOOM_STEP = 0.25;

/**
 * Choosing the square cut of a picture of width by height pixels, as
 * profile photos are cut elsewhere: a fixed square in which a drag moves
 * the picture and a pinch or the wheel zooms, a zoom slider labelled
 * zoomLabel between buttons that zoom out and in, and hint below, which
 * also names the square for assistive technology; cropLabel says what
 * the square is, such as "Bildausschnitt".
 */
export function MolImageCropper(props: {
  src: string;
  alt: string;
  width: number;
  height: number;
  crop: ImageCrop;
  hint: string;
  cropLabel: string;
  zoomLabel: string;
  zoomOutLabel: string;
  zoomInLabel: string;
  onCropChange: (crop: ImageCrop) => void;
}): ReactElement {
  const { width, height, crop, onCropChange } = props;
  const shorter = Math.min(width, height);
  const level = shorter / crop.size;
  const zoomTo = (next: number) =>
    onCropChange(zoomedCrop(crop, shorter / next, width, height));
  return (
    <div className={frame}>
      <AtomImageCrop
        src={props.src}
        alt={props.alt}
        width={width}
        height={height}
        crop={crop}
        label={props.hint}
        roleDescription={props.cropLabel}
        onCropChange={onCropChange}
      />
      <div className={zoom}>
        <AtomButton
          label={props.zoomOutLabel}
          glyph={glyphs.minus}
          appearance="quiet"
          onPress={() => zoomTo(Math.max(1, level - ZOOM_STEP))}
        />
        <AtomSlider
          label={props.zoomLabel}
          value={level}
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          onChange={zoomTo}
        />
        <AtomButton
          label={props.zoomInLabel}
          glyph={glyphs.plus}
          appearance="quiet"
          onPress={() => zoomTo(Math.min(MAX_ZOOM, level + ZOOM_STEP))}
        />
      </div>
      <AtomText text={props.hint} font="body-small" color="muted" />
    </div>
  );
}
