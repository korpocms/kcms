# @kcms/plugin-api

The TypeScript side of the KCMS plugin contract
([ADR 012](../../docs/architecture/adr/012_plugin_frontend_extension_api.md)),
contract version 0.1.0, the counterpart of the Composer package
`kcms/plugin-api` in `packages/plugin-api-php`. Both always carry the same
version. Any 0.x minor version may break the contract.

The core provides this package at runtime through the import map of the
built app; plugin bundles mark it as external, like `react`,
`react-dom`, `react/jsx-runtime`, and `@kcms/ui/*`, and never bundle it.
The peer dependencies name the versions of those shared libraries that
belong to the contract. `@kcms/ui` is not an npm package: plugins in this
repository resolve it to `frontend/src/design-system/` with a tsconfig
path.

A plugin bundle is an ES module whose default export is a `PluginRegister`
function. The core calls it once per signed-in user with a
`PluginRegistrar`, which records the plugin's pages, and a `PluginHost`,
which gives the plugin an API client bound to `/api/plugins/<id>/`, the
user's permissions for UI visibility, and browser storage scoped to the
plugin and the user.

Navigation entries are not registered here: the plugin declares them in
its backend (`Registrar::navigation()`), which filters them by
permission. A navigation path `/plugins/<id>/…` shows the page the
frontend registered for the rest of the path.

`plugins/example` in this repository is the reference plugin.
