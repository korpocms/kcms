import type { ReactElement } from "react";
import { Label, Slider, SliderThumb, SliderTrack } from "react-aria-components";
import { slider, thumb, track } from "./atom-slider.css.ts";

/**
 * A slider for a number from min to max in steps of step, with its label
 * at the start, such as "Zoom". Dragging, pressing the track, and the
 * arrow, Page, Home, and End keys change it.
 */
export function AtomSlider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}): ReactElement {
  return (
    <Slider
      className={slider}
      value={props.value}
      minValue={props.min}
      maxValue={props.max}
      step={props.step}
      onChange={props.onChange}
    >
      <Label>{props.label}</Label>
      <SliderTrack className={track}>
        <SliderThumb className={thumb} />
      </SliderTrack>
    </Slider>
  );
}
