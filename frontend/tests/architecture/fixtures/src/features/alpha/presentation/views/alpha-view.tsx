// Allowed: an npm package, which the allow-list does not govern.
import { useState } from "react";
// Allowed: views may use @kcms/ui.
import { Button } from "@kcms/ui";

export const alphaView = Button;
export const AlphaView = () => <p>{useState(Button)[0]}</p>;
