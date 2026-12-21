# Example plugin

The reference plugin of the KCMS plugin contract 0.1
([ADR 011](../../docs/architecture/adr/011_plugin_backend_extension_api.md)).
It keeps short notes and shows what a plugin can register: two
permissions, two API operations, a navigation entry, and a migration that
creates its own table.

It lives outside both module graphs: first-party code never references it
(ARCH-10), and it uses only `Kcms\PluginApi` from the core.

| Part | What it is |
| --- | --- |
| `kcms-package.json` | The manifest, format 1 |
| `backend/src/ExamplePlugin.php` | The entry class `KcmsPlugin\Example\ExamplePlugin` |
| `backend/src/Notes.php` | The notes, stored through the plugin database |
| `backend/migrations/` | Doctrine migrations in `KcmsPlugin\Example\Migrations`, history table `plugin_example_migrations` |
| `frontend/` | The frontend bundle (ADR 012), a notes page; see its README |

## Trying It

The Docker development environment links this directory as an installed
plugin through `KCMS_LINKED_PLUGINS=plugins/example` in `compose.yaml`. As
an administrator, enable it, which runs its migration:

```sh
curl -X POST http://localhost:5173/api/v1/packages.plugins.enable \
  -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' \
  -b '__Host-kcms-session=<session>' -d '{"id": "example"}'
```

Then call its operations below `/api/plugins/example/`:

- `v1/notes.add` with `{"text": "…"}` needs `example.notes.write`.
- `v1/notes.list` with `{}` needs `example.notes.read`.

Administrators hold both permissions implicitly.
