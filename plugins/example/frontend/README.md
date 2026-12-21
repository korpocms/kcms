# Frontend

The frontend bundle of the example plugin (ADR 012): a notes page at
`/app/plugins/example/`, which lists the notes and lets users with
`example.notes.write` add one. It uses only `@kcms/plugin-api`, React, and
the `@kcms/ui` layers icons through organisms. `tsconfig.json` resolves
`@kcms/ui/*` to the design system in `frontend/src/design-system/`.

`npm run build` (from this directory, or `npm run build --workspace
kcms-plugin-example-frontend` from anywhere in the repository) writes
`dist/entry.js`,
the entry module that `kcms-package.json` names in `frontend.entry`. The
build keeps the shared libraries as bare imports, which the import map of
the built app resolves.

`dist/` is the content of the plugin's frontend role directory. In the
Docker built-app environment (`compose.built.yaml`), Apache serves
`dist/` of every linked plugin at `/app/plugins/<id>/<version>/`, the URL
an installed plugin's files are copied to. Under the Vite dev server,
plugin pages show that they need the built app.
