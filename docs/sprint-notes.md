# Sprint Notes

Temporary changes made for the current sprint, and how to undo each one
when the sprint ends. Remove an entry once it is reverted, and this file
once it is empty.

## Release Every Push to Main

Added 2026-12-22.

Every push to `main` runs the CI workflows inside the `Release` workflow.
If all of them pass, the job `tag` tags the pushed commit with the next
alpha version, such as `v0.1.0-alpha.7` after `v0.1.0-alpha.6`, and the
run publishes it. Every changed place carries the comment "Temporary, for
the current sprint".

To revert:

1. In `.github/workflows/api-generated-code.yml`,
   `end-to-end.yml`, `frontend-quality.yml`, and `php-quality.yml`,
   replace `workflow_call:` with the push trigger again and drop the
   comment above `on:`:

   ```yaml
   on:
     pull_request:
     push:
       branches:
         - main
   ```

2. In `.github/workflows/release.yml`, remove `branches: [main]` from the
   `push` trigger, so only `v*` tags start a release.
3. In the same file, remove the jobs `api-generated-code`, `end-to-end`,
   `frontend-quality`, `php-quality`, and `tag`, and the sprint comment at
   the top.
4. In the job `build`, remove `needs: tag`, set its condition back to
   `if: github.event_name == 'push'`, and replace
   `${{ needs.tag.outputs.tag || github.ref_name }}` with
   `${{ github.ref_name }}`.
5. Remove the sprint paragraph from "Triggers" in
   `tools/release/README.md` and the sprint sentences from "Official
   signing workflow" in ADR 016. Add a revision history entry to ADR 016.
6. Release by pushing a tag again, as before the sprint:

   ```sh
   git tag -a v0.1.0-alpha.<n> -m "KCMS 0.1.0-alpha.<n>"
   git push origin v0.1.0-alpha.<n>
   ```

Run `actionlint .github/workflows/*.yml` before pushing the revert.

## Update the Demo After Every Release

Added 2026-12-22.

The job `demo` of the `Release` workflow makes the demo instance install
each release right after it is published (`tools/release/README.md`,
"Demo instance"). Together with the entry above, every push to `main`
that passes CI reaches `https://demo.korpocms.de` within minutes. The job
itself is not temporary; its setup for the sprint is:

-   The repository variable `KCMS_DEMO_URL` is `https://demo.korpocms.de`.
-   The environment `demo` holds the secrets `KCMS_DEMO_EMAIL` and
    `KCMS_DEMO_PASSWORD` of an account on the demo instance that holds
    `system.jobs.run` and `system.info.read`.

To turn it off:

1. Delete the repository variable `KCMS_DEMO_URL`. The job is skipped
   from the next release on, and the demo updates itself at its next
   update check instead.
2. Delete both secrets from the environment `demo`, and the account from
   the demo instance.

Reverting the entry above alone keeps this job: it then updates the demo
after every tagged release.
