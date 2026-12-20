// Forbidden: renders a view that does not return a template in every case.
import { AlphaDetailView } from "../views/alpha-detail-view";

export const AlphaDetailScreen = () => (
  <AlphaDetailView state={{ kind: "missing" }} />
);
