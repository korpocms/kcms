import { afterEach } from "vitest";
import { captureScreenshots } from "./screenshots";

/**
 * Loaded only by the storybook Vitest project when VISUAL=1: after every
 * story has run its play function and axe, compare it with its baselines.
 */
afterEach(captureScreenshots);
