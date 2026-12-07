---
type: design-prd
repos:
  - identifier: kcms-react
    sha: c8a12bbb69ba76dd5bbf6a381305a56dff812e0d
---

# Backup and Restore

## Problem to Solve

Instance administrators need to recover from accidental changes, failed
updates, hosting failures, or a move to a new host while preserving
installation data. They need a clear way to create a complete backup
and restore it without reconstructing the database, configuration, and
files by hand. The project has no documented product experience for
creating or restoring backups.

## Success

Task-based checks show that administrators can create a backup, see its
status, and restore the expected installation data to either a fresh
installation or the current instance.

## Proposed Solution

Provide in-CMS workflows for instance administrators to create a
complete backup archive, download it, and restore it to a fresh or
current installation. This gives administrators a consistent recovery
path without relying on hosting-provider tools.

## Solution Details

### A backup includes all durable installation data

Each backup includes the database, installation configuration and
secrets, and all persistent storage, including uploaded and plugin-owned
files. It records the CMS and plugin versions needed to rebuild the
application code during restoration; replaceable code itself is not
included.

### Administrators create and download backups on demand

Administrators start a full backup in the CMS, see whether it completed,
and download the archive. They are responsible for keeping a copy away
from the instance host. The first release does not provide scheduled
backups or remote backup destinations.

### Administrators can restore to a fresh or current installation

Administrators can use a backup to restore a fresh installation or
replace the current installation's data. Before replacing current data,
the CMS clearly explains what will be replaced and requires explicit
confirmation. The CMS does not create a safety backup automatically.

If the backup cannot be restored, the CMS explains what failed and what
the administrator can do next.

## Alternative Solutions Considered

### Delegate backups to hosting providers or external tools

The CMS provides its own backup and restore workflows so administrators
have a consistent experience across hosting providers.

### Scheduled or remote backups in the first release

The first release focuses on backups started by an administrator and
downloaded as an archive. Scheduling and remote destinations can be
considered later.

### Partial or database-only backups

The product creates a complete backup of durable installation data so
administrators do not have to decide which pieces are needed for a
successful restore.

## Scope

This PRD covers complete, on-demand backups and restoration to a fresh
or current installation. The first release does not include scheduled
backups, remote destinations, or selectable partial backups.

## Deferred to TDD

Define the archive format, data consistency across the database and
storage files, handling for large or interrupted backups, archive
protection, and how restoration obtains compatible core and plugin
packages. Define recovery behavior when a required package version is
unavailable.

Related technical decisions:

- [ADR 007 — Database Schema and Migrations](../../../architecture/adr/007_database_schema_and_migrations.md)
- [ADR 014 — Package Management Architecture](../../../architecture/adr/014_package_management_architecture.md)
- [ADR 019 — Persistent Installation Storage](../../../architecture/adr/019_persistent_installation_storage.md)
- [ADR 020 — Backup and Restore Strategy](../../../architecture/adr/020_backup_and_restore_strategy.md)
