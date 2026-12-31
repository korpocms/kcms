# Software and Plugin Updates

**Plugin parts deferred:** The plugin system was removed from the
application on 2026-12-21. It returns once the plugin boundary is
redesigned for typed failures instead of exceptions. Until then, updates
cover only the CMS core, and the plugin parts of this PRD describe
intended behavior that the product does not offer.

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
compatibility or action-required warnings. For now, the change summary
is a link to the changes on GitHub, and the only warning is that an
update needs a newer PHP version. The first release does not
include update scheduling or a configurable maintenance window.

Administrators change the mode on the Updates page:

- "Automatisch", the default: KCMS installs new versions by itself.
- "Manuell": updates wait until an administrator installs them. The
  setting says that this also holds for security updates.

A change takes effect at once:

- After a change to automatic, a version that waits is installed soon.
  The setting says so before it is saved. A failed update is tried
  again, but one that KCMS gave up on waits for an administrator.
- A change to manual does not stop an update that has started.

The mode cannot be changed while an update is being installed.

### Major updates wait only for plugins that are not ready

Automatic mode also applies major CMS updates, together with the plugin
updates they need. When an installed plugin does not support a new
major version yet, that update is not applied automatically.
Administrators see which plugins block it and decide whether to wait
or to update anyway, which disables those plugins. Plugins never hold
back other CMS updates.

### Administrators see the state of updates in one place

The page "Updates" in the System menu shows administrators the
installed version, the update mode, and the last check. It says whether
KCMS is up to date or where the update to a newer version stands:

- A version is available, and whether it installs itself or waits.
- A version is being installed.
- A version needs a newer PHP version than the server runs. KCMS does
  not install it, and offers the newest version that fits instead if
  there is one.
- An update failed, why in one plain sentence, and when KCMS tries
  again. The technical text is folded away below.

The page links to the changes of the new version, the source code, the
licence, and the technical log. Administrators can look for updates at
any time.

An update that waits for an administrator, because of manual mode or
because KCMS stopped trying, shows as a badge on "Updates" in the menu
and as a task in "Zu erledigen" on the start page. This is the only
notice.

### Administrators start an update and watch it

Administrators can install the available version at once, in both modes,
and start a failed update again without waiting for KCMS. Both ask first
in the same dialog. It names the old and the new version, links to the
changes, and says that the site is paused briefly.

The page then shows how far the update is:

- "Wird vorbereitet": the site works as usual.
- "Website kurz pausiert": visitors see the short notice.
- "Fertig": the page loads again in the new version.

The update goes on when the page is closed, and the page shows the
current stage when it is opened again. If the update fails, the page
says why and offers to try again. If it cannot start, because a newer
version replaced it, an update already runs, or the PHP version does not
fit, the page says so and shows the current state.

### Updates are recorded in the general activity log

Administrators can review update history, including the package,
version, date, and outcome, as part of the instance's general activity
log. Failed updates explain what happened.

These entries are not built yet. Until then, the Updates page shows the
last completed update, and the technical log holds the history.

### Updates run silently

Administrators do not need to do anything for routine updates. Visitors
may see a short notice that the site is being updated, usually for a
few seconds. Successful updates appear only in the activity log; the
product does not show notices for them.

### Failed updates recover on their own

When an update fails, the system restores the previous state, and the
site keeps running on the previous version. The activity log explains
what happened in plain words, with detailed logs for admins who need
technical information. The system tries the update again later. Only
when the same update fails repeatedly does it stop trying and send
administrators one e-mail with a broad explanation and what to do next.
If the previous state cannot be restored, the product explains the
recovery options instead of promising a full rollback.

The e-mail is not built yet. Until then, only the Updates page, its
badge, the task on the start page, and the technical log show that KCMS
stopped trying.

## Alternative Solutions Considered

### Offer only manual updates

The product offers both automatic and manual modes so each instance
administrator can choose how much control to keep over updates.

### Add update scheduling in the first release

The first release does not include maintenance windows. Scheduling can
be added later; the technical design should leave room for it.

### Leave failed-update recovery entirely to administrators

The product restores the previous state when it is safe to do so and
gives administrators a clear recovery summary when it cannot.

### Notify administrators about every update

Administrators of association sites often log in rarely. Notices for
routine events would make every visit feel like a chore, so the product
contacts them only when it cannot resolve a failure itself.

## Scope

This PRD covers finding, applying, and recovering from CMS core and
plugin updates. It defines an instance-wide automatic or manual mode,
change summaries and warnings in manual mode, and update records in the
general activity log. The first release has no scheduled update window.
Backup and restore workflows are covered separately.

## Deferred to TDD

Choose how update work is triggered on shared hosting. The technical
design should allow a scheduled update window to be added later. The
previous request-triggered checks with backoff are a reference point,
not a committed implementation. Define compatibility and migration
checks, when code rollback is safe (especially after database
migrations), how to recover on hosting without atomic release changes,
and the recovery steps when rollback is not possible.

Related technical decisions:

- [ADR 014 — Package Management Architecture](../architecture/adr/014_package_management_architecture.md)
- [ADR 015 — Update Repository Architecture](../architecture/adr/015_update_repository_architecture.md)
- [ADR 016 — Package Integrity and Signature Verification](../architecture/adr/016_package_integrity_and_signature_verification.md)
- [ADR 017 — Application Update and Rollback Strategy](../architecture/adr/017_application_update_and_rollback_strategy.md)
- [ADR 018 — Automated Update and Plugin Migrations](../architecture/adr/018_automated_update_and_plugin_migrations.md)
- [ADR 020 — Backup and Restore Strategy](../architecture/adr/020_backup_and_restore_strategy.md)
