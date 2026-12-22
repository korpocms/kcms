import { style } from "@vanilla-extract/css";
import { input } from "../input/atom-input.css.ts";

export const textArea = style([
  input,
  { display: "block", resize: "vertical" },
]);
