# Release Tooling

Publisher tooling that builds, indexes, and signs release packages as
described in [ADR 014](../../docs/architecture/adr/014_package_management_architecture.md),
[ADR 015](../../docs/architecture/adr/015_update_repository_architecture.md), and
[ADR 016](../../docs/architecture/adr/016_package_integrity_and_signature_verification.md).
It is outside the backend and frontend module graphs: application code never
imports it, and it is never part of a release package: `package.sh` refuses
staged contents that include `tools/` (ARCH-14).
