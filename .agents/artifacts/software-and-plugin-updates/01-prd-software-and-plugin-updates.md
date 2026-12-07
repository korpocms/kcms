---
type: design-prd
repos:
  - identifier: kcms-react
    sha: c8a12bbb69ba76dd5bbf6a381305a56dff812e0d
---

# Software and Plugin Updates

## Problem to Solve

Instance administrators need to keep the CMS and its plugins current
while keeping their community site available and their data intact. They
need a clear way to understand available updates, decide when to apply
them, and know what to do if an update fails. The project has no
documented product experience for these tasks.

## Success

Task-based checks show that administrators can find an available update,
understand what it changes, make an informed choice, and understand the
result or next step if the update fails.

## Proposed Solution

Use one update workflow for CMS core and plugins. Instance
administrators choose automatic mode, which applies eligible updates
without per-update approval, or manual mode, which waits for an
administrator to start each update. The first release has no
configurable update window.

## Solution Details

### Administrators choose automatic or manual update mode

The selected mode applies to both CMS core and plugins. In automatic
mode, the system applies eligible updates without asking for approval
for each one. In manual mode, the system presents available updates and
waits for an administrator to start each update. Before starting an
update, administrators see a concise change summary and any
compatibility or action-required warnings. The first release does not
include update scheduling or a configurable maintenance window.

### Updates are recorded in the general activity log

Administrators can review update history, including the package,
version, date, and outcome, as part of the instance's general activity
log. Failed updates explain what happened. The log's screen location
and prominence are open until the broader application UI structure is
defined.

### Failed updates get a clear recovery summary

When an update fails, administrators first see a broad explanation of
what happened and what to do next. Detailed logs remain available for
admins who need technical information. The system automatically
restores the previous code release when it can do so safely. If it
cannot, the product explains the recovery options instead of promising
a full rollback.

## Alternative Solutions Considered

### Offer only manual updates

The product offers both automatic and manual modes so each instance
administrator can choose how much control to keep over updates.

### Add update scheduling in the first release

The first release does not include maintenance windows. Scheduling can
be added later; the technical design should leave room for it.

### Leave failed-update recovery entirely to administrators

The product restores the previous code when it is safe to do so and
gives administrators a clear recovery summary when it cannot.

## Scope

This PRD covers finding, applying, and recovering from CMS core and
plugin updates. It defines an instance-wide automatic or manual mode,
change summaries and warnings in manual mode, and update records in the
general activity log. The first release has no scheduled update window.
The placement of update status and history in the UI is deferred until
the broader application UI structure is defined. Backup and restore
workflows are covered separately.

## Deferred to TDD

Choose how update work is triggered on shared hosting. The technical
design should allow a scheduled update window to be added later. The
previous request-triggered checks with backoff are a reference point,
not a committed implementation. Define compatibility and migration
checks, when code rollback is safe (especially after database
migrations), how to recover on hosting without atomic release changes,
and the recovery steps when rollback is not possible.

Related technical decisions:

- [ADR 014 — Package Management Architecture](../../../architecture/adr/014_package_management_architecture.md)
- [ADR 015 — Update Repository Architecture](../../../architecture/adr/015_update_repository_architecture.md)
- [ADR 016 — Package Integrity and Signature Verification](../../../architecture/adr/016_package_integrity_and_signature_verification.md)
- [ADR 017 — Application Update and Rollback Strategy](../../../architecture/adr/017_application_update_and_rollback_strategy.md)
- [ADR 018 — Automated Update and Plugin Migrations](../../../architecture/adr/018_automated_update_and_plugin_migrations.md)
- [ADR 020 — Backup and Restore Strategy](../../../architecture/adr/020_backup_and_restore_strategy.md)
