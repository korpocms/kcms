# Release Tooling

Publisher tooling that builds, indexes, and signs release packages as
described in [ADR 014](../../docs/architecture/adr/014_package_management_architecture.md),
[ADR 015](../../docs/architecture/adr/015_update_repository_architecture.md), and
[ADR 016](../../docs/architecture/adr/016_package_integrity_and_signature_verification.md).
It is outside the backend and frontend module graphs: application code never
imports it, and it is never part of a release package: `package.sh` refuses
staged contents that include `tools/` (ARCH-14).

## Keys and Certificates

Each repository has one root key and a signing key certified by it
(ADR 016). Key files are secrets: keep them outside the repository and
never commit them. `generate-key.php` refuses to overwrite existing files.

```sh
php tools/release/bin/generate-key.php --role root --out-dir <offline dir>
php tools/release/bin/generate-key.php --role signing --out-dir <signing dir>
php tools/release/bin/certify-key.php --root-key <offline dir>/root_key \
    --public-key <signing dir>/signing_key.pub --key-version 1 > certificate.json
```

`root_key.pub` is the key administrators trust when they add the source.
To rotate or revoke a signing key, generate a new one and certify it with
a key version higher than every earlier one.

The root key signs exactly these bytes, joined by `\n` without a trailing
newline: the line `kcms-signing-key`, the key version in decimal, and the
signing public key in canonical Base64:

```text
"kcms-signing-key\n" . keyVersion . "\n" . base64(publicKey)
```

## Index and Signature

`build-index.php` builds the index from the publisher's release records.
`--expires 2027-01-04T00:00:00Z` adds an expiry in RFC 3339 UTC, the form
`YYYY-MM-DDTHH:MM:SSZ` only. Plugin manifests state the contract they need
as `requires.contract` (`write-manifest.php --requires-contract ^1.2`);
core manifests list the contract versions they implement as
`provides.contracts` (`--provides-contract 1.2.0`, repeatable).

```sh
php tools/release/bin/sign-index.php --key <signing dir>/signing_key \
    --certificate certificate.json index.json
php tools/release/bin/verify-index.php --root-key root_key.pub index.json
```

`sign-index.php` refuses a signing key that does not match the certificate
and writes `index.json.sig`, the signature envelope in format 1. The
format may still change before the first real installation. All keys and signatures are canonical Base64; `signature` is a
detached Ed25519 signature over the raw bytes of `index.json`:

```json
{
  "format": 1,
  "certificate": { "keyVersion": 1, "publicKey": "<Base64>", "signature": "<Base64>" },
  "signature": "<Base64>"
}
```

## Official Pipeline

The workflow `.github/workflows/release.yml` publishes the official
repository at `https://korpocms.github.io/kcms/` under the repository name
`kcms-official` ([ADR 015](../../docs/architecture/adr/015_update_repository_architecture.md)).
It is the signing workflow of
[ADR 016](../../docs/architecture/adr/016_package_integrity_and_signature_verification.md).

### Triggers

A pushed tag such as `v0.1.0-alpha.1` publishes a release. The tag is `v`
followed by a SemVer version, and the tagged commit must be part of `main`.

Temporarily, for the current sprint, every push to `main` also publishes a
release. The workflow first calls the CI workflows `API generated code`,
`End-to-end tests`, `Frontend quality`, and `PHP quality`, which in turn
no longer run on that push themselves. Only if all of them pass, the job
`tag` tags the pushed commit with the next alpha version
after the newest `v*-alpha.*` tag, for example `v0.1.0-alpha.7` after
`v0.1.0-alpha.6`, and the run builds and publishes that tag. A tag pushed
with the workflow token starts no run of its own. A commit that already
carries a `v*` tag is left to the run of that tag. While a run is busy,
GitHub keeps only the newest waiting run, so a quick series of pushes
publishes only its last commit. The steps to revert this are in the
[sprint notes](../../docs/sprint-notes.md).
The weekly schedule on Monday at 03:00 UTC and a manual start of the
workflow only re-sign the index, so it never reaches its 14-day expiry.
Runs never overlap and never cancel each other.

### Jobs

GitHub gives each job only one environment, so the workflow has three
jobs.

The build job runs only for tags, pushed or created by the job `tag`, and
has no secrets.
`ci/build.sh <tag> [<out dir>]` checks the tag, exports the tagged commit
with `git archive`, and runs `package.sh` with the commit time as source
date. It then writes the index entry with `make-entry.php`, builds the
install zip with `install-archive.sh`, and writes `SHA256SUMS`. The files
go to the next job as the workflow artifact `release-files`. The same tag
always gives byte-identical zips, so anyone can rebuild a release and
compare it. To run it locally, use a clone whose `origin/main` contains
the tag, with PHP 8.5, Node.js, Composer, `zip`, and GNU coreutils:

```sh
tools/release/ci/build.sh v0.1.0-alpha.1 out
```

The publish job runs in the environment `release`, which allows the branch
`main` and `v*` tags. For a tag, `ci/release.sh` creates the GitHub Release,
marked as a pre-release if the version has one, and attaches the zips and
`SHA256SUMS`. It does nothing that is already done, so a failed run can be
started again: it attaches missing files and publishes a release left as
a draft. It fails if the release holds a file that differs from the built
one or that the build did not produce. `ci/record.sh` adds the entry to the
release records. It skips an entry that is already recorded with the same
digest and fails on a different one. On every run, `ci/assemble-site.sh`
builds the index with `build-index.php`: the sequence is the current time
in milliseconds, at least one above the last published sequence, the index
expires in 14 days, and retention keeps 10 recent versions. It copies every
listed archive from its GitHub Release (tag `v<version>` for `kcms-core`)
into the site and checks size and digest. The job then pushes the release
records. The push fails instead of overwriting records that changed in the
meantime. The job signs the index with `sign-index.php`: the secret is
written to a file only the runner user can read, and a final step removes
it even when signing fails. `verify-index.php` checks the signature with
`release/keys/root_key.pub` before the job hands the site on.

The deploy job runs in the environment `github-pages` and publishes the
site. `ci/check-published.sh <url> <root key> <expected dir>` then
downloads the published index and signature and compares them with the
signed files of the publish job (the artifact `signed-index`). The Pages
CDN can serve the previous files for a while, so it retries for up to ten
minutes before it fails. When both files match, it verifies them.

### Release Records

The release records are the publisher's authoritative copy of the index
(ADR 016). They live on the orphan branch `release-records`, which the
publish job creates on its first run. Only the publish job writes to it.
It holds `<package id>/<version>.json` for every published version and
`sequence`, the last published sequence. The index is always built from
this branch, never from the published site.

### Retention

`build-index.php --keep-recent <n>` limits the index. For each package it
keeps every version among the newest `n`, pre-releases included. It also
keeps the newest version that is not a pre-release of every major.minor
line. The pipeline uses `--keep-recent 10`. Without the option, the index
lists every recorded version.

The updater installs the newest candidate directly, so an installation
that lags behind needs no versions in between. An installation held back
on an older line still finds the best version of that line. Pruned
versions stay in their release records and remain downloadable from
GitHub Releases.

`--add <entry.json>` is optional. Without it, `build-index.php` builds the
index from the records alone, which is what a re-signing run needs.

### Install Zip

During the alpha, a first installation starts from an interim install zip
([ADR 025](../../docs/architecture/adr/025_installation_process.md)).
`install-archive.sh` builds `kcms-install-<version>.zip` from the core
package:

```sh
tools/release/install-archive.sh --core out/kcms-core-<version>.zip \
    --url https://korpocms.github.io/kcms/ --repository kcms-official \
    --root-key release/keys/root_key.pub --source-date <unix epoch> --out out/
```

`ci/build.sh` passes the commit time of the tag as `--source-date`.

The zip holds the release's `public/` directory, a `kcms-paths.php` that
points at `kcms/releases/<version>` and `kcms/data`, and the core package
in `kcms/releases/<version>/`. `kcms/data/config/repositories.php`
configures the official repository as the only source. `kcms/` carries a
`.htaccess` that denies all HTTP access, and every directory below it
carries an empty `index.php`. The zip is reproducible like the core package. It is attached
to the GitHub Release with `SHA256SUMS` and is not part of the site.

`bin/write-source-config.php` prints the `repositories.php` file for one
source, with its URL, repository name, and root public key.

### Keys

`release/keys/` in the source repository holds `root_key.pub` and the
current `certificate.json`. Both are public. To set up or rotate the
signing key, create the keys and the certificate as described in Keys and
Certificates. Store the content of `signing_key` as the secret
`KCMS_SIGNING_KEY` of the environment `release`. Commit the new
`certificate.json`, and delete the local copy of the signing key. Keep the
root key as ADR 016 describes under Official keys and its alpha deviation.

### Demo instance

After the deploy, the job `demo` makes the demo instance install the new
release now instead of at its next update check every six hours. The
instance updates itself (ADR 018): `ci/update-demo.sh` only signs in and
runs `packages.update-check` and `packages.update-run` through
`v1/system.jobs.run` until `v1/system.info.get` reports the released
version, for up to 15 minutes.

The job is skipped until the repository variable `KCMS_DEMO_URL` holds
the instance's address, such as `https://demo.example.org`. The
environment `demo` holds the secrets `KCMS_DEMO_EMAIL` and
`KCMS_DEMO_PASSWORD` of an account on the instance that holds
`system.jobs.run` and `system.info.read`. Use an account only for this,
not a person's. The instance must run a prerelease, such as an alpha
installed from the release zip, to be offered the next alpha (ADR 017).

#### Updating Past the Old Check

Releases from 0.1.0-alpha.13 to 0.1.0-alpha.17 cannot update while
OPcache is on: their check compiles the new release with OPcache, which
collides with the files the running release already loaded. Many hosts,
Hetzner among them, do not let an instance turn OPcache off, so give the
running release the syntax-only check of 0.1.0-alpha.18 instead and let
the updater do the rest:

1. Take `backend/src/Features/Packages/DataAccess/FilesystemPackageWorkspace.php`
   from the `kcms-core` zip of 0.1.0-alpha.18 or later. Up to its
   syntax-only check, it is the same file as in the affected releases.
2. Replace the file at the same path in `kcms/releases/<running version>/`
   on the server. Keep the old file off the server, since every PHP file
   in that directory is checked.
3. Run `packages.update-check`, then `packages.update-run` through
   `v1/system.jobs.run`, and repeat `packages.update-run` while it
   reports more work, until `v1/system.info.get` reports the new
   version. The snapshot, migrations, activation, smoke test, and
   rollback of the updater still apply, and the updater removes the old
   release directory with the replaced file.

Remove this part once no installation runs an affected release.
