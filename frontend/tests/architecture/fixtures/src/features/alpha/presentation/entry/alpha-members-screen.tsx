// Allowed: an entry screen that renders a view returning a template in
// every case.
import { AlphaMembersView } from "../views/alpha-members-view";

export const AlphaMembersScreen = () => (
  <AlphaMembersView state={{ kind: "empty" }} />
);
