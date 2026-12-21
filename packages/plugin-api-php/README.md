# kcms/plugin-api

The PHP side of the KCMS plugin contract
([ADR 011](../../docs/architecture/adr/011_plugin_backend_extension_api.md)),
contract version 0.1.0. Any 0.x minor version may break the contract.

The core provides this package at runtime; plugins depend on it during
development and never bundle it (ADR 010). Every type here is contract
surface: changing one changes the contract version.

A plugin's entry class implements `Plugin`. The core calls `register()`
on every request for enabled plugins with a `Registrar`, which records
API operations, permissions, and navigation entries, and a
`PluginContext`, which gives the plugin its logger, storage directory,
permission checks, and database access to its own tables.

`plugins/example` in this repository is the reference plugin.
