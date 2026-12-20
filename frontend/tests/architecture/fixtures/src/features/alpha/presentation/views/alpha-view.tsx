// Allowed: an npm package, which the allow-list does not govern.
import { useState } from "react";
// Allowed: views may use the exported layers of @kcms/ui and the
// messages of their feature.
import { Button } from "@kcms/ui/atoms/button/button-label";
import { alphaMessages } from "../messages/alpha-messages";
// Forbidden: tokens are not exported by @kcms/ui.
import { colorPrimary } from "@kcms/ui/tokens/color-tokens";

export const alphaView = Button;
export const AlphaView = () => (
  <p>
    {useState(Button)[0]}
    {alphaMessages.title}
    {colorPrimary}
  </p>
);
