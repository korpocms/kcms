# ADR 016: Package Integrity and Signature Verification

-   **Number:** 016
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [014_package_management_architecture.md](./014_package_management_architecture.md);
    [015_update_repository_architecture.md](./015_update_repository_architecture.md);
    [017_application_update_and_rollback_strategy.md](./017_application_update_and_rollback_strategy.md)

## Context

The updater and plugin manager download executable PHP code and frontend
JavaScript from repositories. HTTPS alone does not prove that a package
was published by the expected publisher, especially if repository
hosting or transport credentials are compromised.

Each repository is one publisher's channel for its own packages, not a
store for unrelated publishers. Administrators trust a repository as a
source, including its signing identity
([PRD 002](../../product/002_plugin_management_for_instance_administrators.md)).
Repositories should remain hostable as plain static files, for example
on ordinary webspace or a static pages service.

## Decision Drivers

-   Verify package integrity and publisher authenticity.
-   Protect against tampered archives and metadata.
-   Keep trust decisions explicit and auditable.
-   Support independent publishers and repositories.
-   Keep repositories hostable as static files without server-side
    logic.
-   Use cryptography that is available on ordinary PHP shared hosting.

## Considered Options

### Option 1: Cryptographic package signatures plus hashes

Sign package metadata or package digests with publisher-controlled
private keys; installations verify with trusted public keys.

**Advantages:**

-   Authenticates publisher and detects tampering.

**Disadvantages:**

-   Requires key management, rotation, and revocation procedures.

### Option 2: HTTPS and hashes only

Use TLS and an unsigned checksum from the repository.

**Advantages:**

-   Easy to implement and detects accidental corruption.

**Disadvantages:**

-   A compromised repository can replace both package and checksum.

### Option 3: Unsigned packages

Trust repository contents implicitly.

**Advantages:**

-   Lowest implementation effort.

**Disadvantages:**

-   Insufficient assurance for executable updates and plugins.

## Decision

Use Option 1. Every package from every repository source is verified
by signature. HTTPS remains required for transport but is not
considered a substitute for signatures.

The following rules are mandatory:

-   **Scheme:** Signatures use Ed25519 through PHP's bundled `sodium`
    extension.
-   **Root and signing keys:** Each repository source has one root key,
    held by its publisher. Administrators trust the root key when they
    add the source. The root key certifies the signing key that signs
    the index (see Key rotation and revocation).
-   **Signed object:** The publisher signs the repository index, not
    each archive. The signature is a detached Ed25519 signature over the
    raw bytes of the index file.
-   **Digests in the index:** The index lists a SHA-256 digest for every
    package archive. The signature therefore covers the archives as well
    as all package metadata.
-   **Sequence:** The index carries a sequence value that increases with
    every publication, such as the UTC publication time. Installations
    store the highest value they have accepted per source and reject
    any index with a lower value.
-   **Untrusted host:** Repository hosting is untrusted. The publisher
    keeps the authoritative copy of the index together with the signing
    key, and generates and signs every new index from that copy. The
    publisher only writes to the host and never derives a new index
    from content read back from it.

### Key rotation and revocation

-   **Certificate:** The index carries a certificate for its signing
    key: the signing key's public key and a key version number, signed
    by the root key. Installations verify the certificate with the
    trusted root key, then the index with the certified signing key.
-   **Key version:** Installations store the highest key version they
    have accepted per source and reject any index signed with a lower
    key version.
-   **Rotation:** The publisher creates a new signing key and a
    certificate with a higher key version and signs the next index with
    it. Installations switch to it on their next update check.
-   **Revocation after a leak:** the same step. Once an installation has
    seen the higher key version, indexes signed with the leaked key are
    rejected; without the root key, an attacker cannot certify a higher
    version.
-   **Root key compromise** cannot be handled automatically.
    Administrators remove the source and add it again with the new root
    key; for the official repository, the change is announced outside
    the product. The root key is used rarely, which keeps this case
    rare.

Rotation signed by the old key alone was rejected: after a leak, the
attacker holds the old key as well and could rotate to a key of their
own.

### Index expiry

-   An index may carry an expiry time. If it does, installations reject
    it after that time. The expiry is part of the signed index, so it
    cannot be removed.
-   The official repository always sets an expiry of 14 days and
    re-signs its index weekly through automation, even without a
    release. Other publishers may do the same.
-   An installation that receives only an expired index installs nothing
    new from that source and records an activity entry (ADR 035). If the
    index stays expired, administrators receive one e-mail, as for
    repeatedly failed updates (ADR 018).

Without an expiry, a host attacker who cannot sign could keep serving
the last accepted index and hide every newer one, including a new key
version after a revocation.

### Official keys

For the official repository; other publishers find the same as a
recommendation in the publisher documentation:

-   **Root key:** kept offline, on a hardware token or in an encrypted
    offline backup, held by two maintainers so that losing one copy does
    not lock the project out. It is used only to certify signing keys.
-   **Signing key:** a secret of a dedicated signing workflow that runs
    only for the main branch and release tags, never for pull requests.
    The build produces archives and digests without access to the key;
    the signing workflow adds them to the authoritative index and signs
    it, and also performs the weekly re-signing.
-   **Rotation:** the signing key is rotated once a year, so the
    procedure is practised before an emergency needs it.

### Official signing workflow

The workflow `.github/workflows/release.yml` of `korpocms/kcms`
implements the signing workflow for the official repository (ADR 015).
It runs for pushed `v*` tags, weekly on Monday at 03:00 UTC, and on
manual start. Scheduled and manual runs only re-sign the index.
Temporarily, for the current sprint, it also runs for every push to
`main`: it runs the CI workflows and, only if all of them pass, tags
the pushed commit with the next alpha version and releases that tag. Runs
never overlap. GitHub gives each job only one environment, so the
workflow has three jobs:

-   **Build:** runs only for tags, including the alpha tag created for a
    push to `main`. It checks that the tag is `v`
    followed by a valid SemVer version and that the tagged commit is
    part of `main`. It builds the archives from a clean export of the
    tagged commit, with no access to secrets.
-   **Publish:** runs in the environment `release`, which allows only
    the branch `main` and `v*` tags. Its secret `KCMS_SIGNING_KEY` is
    the only copy of the signing key. The job attaches new archives to
    the GitHub Release, adds the new entry to the release records,
    builds the index with an expiry of 14 days, and signs it. It writes
    the key to a private temporary file only for signing and deletes it
    right after. It verifies the signed index with the root key before
    handing the site on.
-   **Deploy:** runs in the environment `github-pages` and publishes the
    site. Then it downloads the published index and signature, compares
    them with what the publish job built, and verifies them with the root
    key.

The environment `release` has no required reviewer, because the weekly
re-signing runs unattended. The public root key and the current
certificate lie in `release/keys/` of the source repository.

### Alpha deviation for the root key

Decided on 2026-12-21, valid only during the alpha. Until shortly
before the first real installation goes live, one maintainer keeps the
official root key in a password manager. This does not meet Official
keys, which asks for offline storage by two maintainers. Before the
first real installation, the root key moves offline as Official keys
requires. No real installation trusts the root key before then, so the
weaker storage protects only test installations.

Out of scope for this ADR:

-   The index format beyond the fields above, defined in ADR 015.
-   Refusing to install versions older than the installed one, defined
    in ADR 017.

## Rationale

The package manager installs executable code with the privileges of the
CMS. Publisher authentication and tamper detection are therefore
essential security controls.

**Ed25519 through `sodium`:** The `sodium` extension is bundled with PHP
since version 7.2, so verification needs no additional extension or
Composer package on shared hosting. OpenSSL support varies between
hosts, and GnuPG is not available there. Publishers sign with the same
library, so only one signature format exists.

**Signing the index:** Three objects could carry the signature:

-   **Each archive:** simplest, but version and compatibility metadata
    stay unsigned, so an old package could be presented as new.
-   **A manifest per package:** signs metadata and archive, and lets a
    package be verified on its own. This matters only for packages that
    travel without their repository, such as direct uploads, which are
    out of scope.
-   **The repository index:** signs all metadata of a repository in one
    step, matches the trust model of one key per source, and allows a
    sequence value for the whole repository.

Because a repository belongs to exactly one publisher, signing the
index gives the strongest protection with the fewest signed files.

**Raw bytes:** Verifying the exact bytes before parsing avoids
canonicalization rules and keeps unverified input away from the
parser.

**Untrusted host:** If the publisher derived a new index from the one on
the host, an attacker with write access to the host could put back an
older, validly signed index. The publisher would add the new entry,
sign it with a fresh sequence value, and so launder a rollback that
installations would otherwise reject. Keeping the authoritative index
with the key closes this path; anyone who can change that copy can
usually reach the key as well.

## Consequences

### Positive Consequences

-   Detects package tampering and unauthorized publication.
-   Supports trust relationships with multiple publishers.
-   Creates an auditable basis for package acceptance.
-   Protects all repository metadata, not only archives, with one
    signature per publication.
-   Rejects replayed older indexes.
-   Repositories stay static files; all logic lives in the publisher
    tooling and the updater.

### Negative Consequences / Trade-offs

-   Key lifecycle and recovery procedures add operational work.
-   A compromised signing key remains a serious risk.
-   Publishers must keep the authoritative index safe. Losing it means
    rebuilding the index from their own release records.
-   An archive cannot be verified without its index.
-   The index grows with every release unless publishers prune it.

### Neutral Consequences

-   The key-rotation and revocation protocol must still be selected and
    documented.

## Implementation Notes

-   Store the signature next to the index, for example as
    `index.json.sig`, encoded in Base64.
-   **Envelope, format 1** (approved on 2026-12-21; it may still change
    before the first real installation goes live): `index.json.sig` is a JSON object with exactly the fields
    `format` (1), `certificate`, and `signature`. The certificate has
    exactly `keyVersion` (a positive integer), `publicKey`, and
    `signature`. Keys and signatures are canonical Base64. The root key
    signs the bytes `"kcms-signing-key\n" . keyVersion . "\n" .
    publicKey`, with the public key exactly as it appears in the
    envelope; `signature` is the signing key's detached signature over
    the raw index bytes. The index carries the optional expiry as
    `expires` in RFC 3339 UTC, only in the form `YYYY-MM-DDTHH:MM:SSZ`.
-   Verify in this order: index signature, then sequence value, then
    parse the index, then compare the archive digest after download.
    Extract nothing before all checks pass. Because the sequence and
    expiry are fields of the index, the updater runs (proposed
    overnight, pending review): parse the envelope strictly, verify the
    certificate with the root key, reject a lower key version, verify
    the index signature, and only then parse the index and check
    repository, sequence (an equal sequence is the same index read
    again), and expiry.
-   Publish in this order: archives first, then signature and index.
    Upload the index and signature under temporary names and rename
    them once both are present where the host supports it. An
    installation that reads a mismatched pair rejects it and retries
    later.
-   Publishers may prune versions that are no longer worth installing
    from the index to keep its size bounded. Pruned archives can remain
    on the host.
-   Store each source's trusted root key, highest accepted key version,
    and highest accepted sequence value in installation configuration.
    The official repository numbers its index in milliseconds, so the
    stored sequence is a 64-bit number (`BIGINT UNSIGNED`).

## Security Considerations

Never execute package code before successful verification. Protect
private signing keys outside repository hosting. Fail closed when
signature validation fails or required cryptographic support is
unavailable.

A host attacker who cannot sign can still withhold updates by serving a
current but stale state; the sequence value does not detect this. The
index expiry detects it for repositories that use one.

## Open Questions

-   [x] Which signature scheme and PHP library should be used? Ed25519
    through the bundled `sodium` extension.
-   [x] How will installations receive key rotations and emergency
    revocations? Through signing keys that the root key certifies with
    increasing key versions (see Key rotation and revocation).
-   [x] Can administrators explicitly trust third-party publisher keys?
    Yes, as the key of a repository source they add (PRD 002).
-   [x] Should the index carry an expiry so installations can detect
    withheld updates, at the cost of regular re-signing by the
    publisher? Optionally; the official repository always uses one
    (see Index expiry).
-   [x] Should official signing keys be kept offline, away from the
    machines that build packages? The root key is offline with two
    holders; the signing key lives only in a separate signing workflow
    (see Official keys). During the alpha, the root key may be kept in
    a password manager (see Alpha deviation for the root key).

## References

-   014_package_management_architecture.md
-   015_update_repository_architecture.md
-   017_application_update_and_rollback_strategy.md
-   ../../product/002_plugin_management_for_instance_administrators.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-22              Release every push to   Project stakeholders
                          main that passes CI as
                          the next alpha during
                          the sprint

  2026-12-21              Store the accepted      Project stakeholders
                          sequence as a 64-bit
                          number

  2026-12-21              Approve envelope format Project stakeholders
                          1 until the first real
                          installation

  2026-12-21              Describe the official   Project stakeholders
                          signing workflow;
                          allow the root key in
                          a password manager
                          during the alpha

  2026-12-21              Describe the            Project stakeholders
                          provisional envelope
                          format 1 and the
                          verification order
                          (proposed overnight,
                          pending review)

  2026-12-20              Certify versioned       Project stakeholders
                          signing keys with a
                          root key; add an
                          optional index expiry;
                          keep the root key
                          offline

  2026-12-19              Choose Ed25519 index    Project stakeholders
                          signatures; treat
                          repository hosts as
                          untrusted

  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
