// Allowed: own view model, own public-api.
import { useAlpha } from "../view-models/use-alpha";
import { alphaFacade } from "../../domain/public-api/alpha-facade";

export const AlphaScreen = () => <p>{useAlpha() + alphaFacade.name}</p>;
