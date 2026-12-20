// Allowed: own views.
import { alphaView } from "../views/alpha-view";
// Forbidden: presentation must not use data-access.
import { alphaClient } from "../../data-access/alpha-client";
// Forbidden: only views use messages; view models produce no text.
import { alphaMessages } from "../messages/alpha-messages";

export const useAlpha = () =>
  alphaView + alphaClient.name + alphaMessages.title;
