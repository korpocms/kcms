// Allowed: own internal, own data-access.
import { alphaService } from "../alpha-service";
import { alphaClient } from "../../../data-access/alpha-client";

export const createAlpha = () => alphaService + alphaClient.name;
