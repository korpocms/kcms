// Allowed: an npm package, which the allow-list does not govern.
import { useState } from "react";
// Allowed: views may use the exported layers of the design system and the
// messages of their feature.
import { Button } from "../../../../design-system/atoms/button/button-label";
import { alphaMessages } from "../messages/alpha-messages";
// Forbidden: tokens are not exported by the design system.
import { colorPrimary } from "../../../../design-system/tokens/color-tokens";

export const alphaView = Button;
export const AlphaView = () => (
  <p>
    {useState(Button)[0]}
    {alphaMessages.title}
    {colorPrimary}
  </p>
);
