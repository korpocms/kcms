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
and writes `index.json.sig`, the signature envelope in provisional
format 1. All keys and signatures are canonical Base64; `signature` is a
detached Ed25519 signature over the raw bytes of `index.json`:

```json
{
  "format": 1,
  "certificate": { "keyVersion": 1, "publicKey": "<Base64>", "signature": "<Base64>" },
  "signature": "<Base64>"
}
```
