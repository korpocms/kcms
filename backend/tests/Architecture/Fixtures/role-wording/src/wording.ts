// Forbidden lines are 3, 5, 7, 9, and 10; every other line is allowed.
import type { BadgeToneRole } from "../design-system/atoms/badge/roles/badge-tone-role.ts";
export const roleId = "x";
/**
 * The first user, who gets the Administrator role.
 */
export const label = "Benutzerrollen";
export const hint = "Leerzeichen spielen keine Rolle.";
export const title = "Rolle";
export type UserRole = BadgeToneRole;
export const query = "getAllByRole";
export const roleDirectories = ["backend", "public"];
export const words = "rolled back, scroller, Kontrolle, Controller";
