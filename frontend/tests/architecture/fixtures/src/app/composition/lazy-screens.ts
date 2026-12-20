// Allowed: a literal dynamic import of a unit app/composition may use.
export const loadAlphaScreen = () =>
  import("../../features/alpha/presentation/entry/alpha-screen");

// Forbidden: a dynamic import the allow-list does not permit, and a
// computed specifier.
export const loadAlphaService = () =>
  import("../../features/alpha/domain/internal/alpha-service");
export const loadScreen = (screen: string) => import(screen);
