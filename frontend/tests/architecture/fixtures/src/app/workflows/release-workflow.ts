// Allowed: a feature's public-api.
import { betaFacade } from "../../features/beta/domain/public-api/beta-facade";
// Forbidden: publisher tooling and test code.
import { packageIndex } from "../../../tools/release/package-index";
import { fakeClock } from "../../../tests/support/fake-clock";

export const releaseWorkflow = `${betaFacade}${packageIndex}${fakeClock()}`;
