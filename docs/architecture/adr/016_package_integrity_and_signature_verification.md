# ADR 016: Package Integrity and Signature Verification

-   **Number:** 016
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [014_package_management_architecture.md](./014_package_management_architecture.md);
    [015_update_repository_architecture.md](./015_update_repository_architecture.md)

## Context

The updater and plugin manager download executable PHP code and frontend
JavaScript from repositories. HTTPS alone does not prove that a package
was published by the expected publisher, especially if repository
hosting or transport credentials are compromised.

## Decision Drivers

-   Verify package integrity and publisher authenticity.
-   Protect against tampered archives and metadata.
-   Keep trust decisions explicit and auditable.
-   Support independent publishers and repositories.

## Considered Options

### Option 1: Cryptographic package signatures plus hashes

Sign package metadata or package digests with publisher-controlled
private keys; installations verify with trusted public keys.

**Advantages:** - A - u - t - h - e - n - t - i - c - a - t - e - s -\
- p - u - b - l - i - s - h - e - r -\
- a - n - d -\
- d - e - t - e - c - t - s -\
- t - a - m - p - e - r - i - n - g - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- k - e - y -\
- m - a - n - a - g - e - m - e - n - t - , -\
- r - o - t - a - t - i - o - n - , -\
- a - n - d -\
- r - e - v - o - c - a - t - i - o - n -\
- p - r - o - c - e - d - u - r - e - s - .

### Option 2: HTTPS and hashes only

Use TLS and an unsigned checksum from the repository.

**Advantages:** - E - a - s - y -\
- t - o -\
- i - m - p - l - e - m - e - n - t -\
- a - n - d -\
- d - e - t - e - c - t - s -\
- a - c - c - i - d - e - n - t - a - l -\
- c - o - r - r - u - p - t - i - o - n - .

**Disadvantages:** - A -\
- c - o - m - p - r - o - m - i - s - e - d -\
- r - e - p - o - s - i - t - o - r - y -\
- c - a - n -\
- r - e - p - l - a - c - e -\
- b - o - t - h -\
- p - a - c - k - a - g - e -\
- a - n - d -\
- c - h - e - c - k - s - u - m - .

### Option 3: Unsigned packages

Trust repository contents implicitly.

**Advantages:** - L - o - w - e - s - t -\
- i - m - p - l - e - m - e - n - t - a - t - i - o - n -\
- e - f - f - o - r - t - .

**Disadvantages:** - I - n - s - u - f - f - i - c - i - e - n - t -\
- a - s - s - u - r - a - n - c - e -\
- f - o - r -\
- e - x - e - c - u - t - a - b - l - e -\
- u - p - d - a - t - e - s -\
- a - n - d -\
- p - l - u - g - i - n - s - .

## Decision

Require cryptographic signature verification for official executable
packages and support trusted publisher keys for additional repositories.
Include a cryptographic digest such as SHA-256 for package integrity.
HTTPS remains required for transport but is not considered a substitute
for package signatures.

## Rationale

The package manager installs executable code with the privileges of the
CMS. Publisher authentication and tamper detection are therefore
essential security controls.

## Consequences

### Positive Consequences

-   Detects package tampering and unauthorized publication.
-   Supports trust relationships with multiple publishers.
-   Creates an auditable basis for package acceptance.

### Negative Consequences / Trade-offs

-   Key lifecycle and recovery procedures add operational work.
-   A compromised signing key remains a serious risk.

### Neutral Consequences

-   The signature format, metadata canonicalization, and key-rotation
    protocol must be selected and documented.

## Implementation Notes

Choose a well-reviewed signature scheme and library available in the
supported PHP environment. Define trusted-key provisioning, rotation,
revocation, and repository publisher identity. Verify signatures before
extracting or executing package contents.

## Security Considerations

Never execute package code before successful verification. Protect
private signing keys outside repository hosting. Fail closed when
signature validation fails or required cryptographic support is
unavailable.

## Open Questions

-   [ ] Which signature scheme and PHP library should be used?
-   [ ] How will installations receive key rotations and emergency
    revocations?
-   [ ] Can administrators explicitly trust third-party publisher keys?

## References

-   014_package_management_architecture.md
-   015_update_repository_architecture.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
