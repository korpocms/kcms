// Allowed: own views.
import { alphaView } from "../views/alpha-view";
// Forbidden: presentation must not use data-access.
import { alphaClient } from "../../data-access/alpha-client";

export const useAlpha = () => alphaView + alphaClient.name;
