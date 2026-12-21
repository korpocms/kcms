# Plugin Management for Instance Administrators

**Deferred:** The plugin system was removed from the application on
2026-12-21. It returns once the plugin boundary is redesigned for typed
failures instead of exceptions. Until then, this PRD describes intended
behavior that the product does not offer.

## Problem to Solve

Instance administrators need to extend the CMS with optional capabilities
without putting the installation or its data at risk. They need a clear
way to discover compatible plugins, understand the effects of lifecycle
actions, and manage plugins safely. The architecture decisions describe
package and plugin lifecycle mechanics, but the product workflows and
user-visible behavior for managing plugins have not yet been defined.

## Success

Task-based usability checks with instance administrators show that they
can complete the main plugin-management tasks and understand the outcome
of each action without confusion or unintended data loss.

## Proposed Solution

Provide an authenticated plugin-management experience for instance
administrators. They add and review repository sources, discover
available plugins, and install or manage plugins through clear lifecycle
workflows. Plugin-author workflows are separate. The initial release
does not support plugins that require other plugins or an open
multi-publisher marketplace.

## Solution Details

[View the plugin-management mockup](mockup-plugin-management.html). It is
a rough illustration of the workflows, not a representation of the
final UI.

### Admins install plugins from configured repositories

Admins discover and install plugins from repository sources configured
for their instance. Direct package uploads are not part of the plugin
installation workflow. A successful installation enables the plugin.

Instance administrators can add multiple repository sources. Before
trusting a source, they review the repository owner, signing identity,
and available plugins. Trust applies to the repository as a source; this
is not an open marketplace for unrelated publishers.
Package integrity and signature checks remain mandatory after a source
is trusted.

### Plugin lists are concise and details are available on demand

Available-plugin lists show the name, summary, version, and publisher.
A plugin detail view shows its compatibility, supported package-level
dependencies, and capabilities. Administrators can open the raw
manifest when they need the underlying package details. The initial
release does not support plugins that require other plugins.

Plugins incompatible with the instance remain visible in the catalog,
but administrators cannot install them. The product explains which
compatibility requirement is unmet. When package verification blocks an
installation, the plugin remains visible as unavailable and the product
explains the reason. Only instance administrators can add repositories
or manage plugin lifecycle actions.

### The overview shows plugin state and affected pages

The plugin overview identifies installed, enabled, disabled, and failed
plugins. It shows which pages use each plugin's blocks, including
whether the published page is affected. Administrators may proceed with
disabling after a warning that identifies affected pages and explains
the impact. Pages remain published, but output from the disabled
plugin's blocks is omitted.

### Uninstalling a plugin preserves its data by default

Uninstalling removes the plugin package but keeps its data. Permanent
plugin-data deletion is a separate, explicit action.

## Alternative Solutions Considered

### Direct package uploads

Admins install from reviewed repository sources. Direct package uploads
are excluded to keep discovery and package verification in one workflow.

### Separate installation from activation

A successful install enables the plugin because the admin installed it
to use its capability. A separate enable step would add friction without
serving a distinct first-release need.

### An open multi-publisher marketplace

Admins evaluate repository sources that provide plugins for their
instance. The initial product does not include an open marketplace for
unrelated publishers to contribute independently.

### Plugin-to-plugin dependencies in the first release

The initial release does not support one plugin requiring another.
Dependency behavior depends on how plugins are divided into packages
and would add lifecycle edge cases before that model is clear.

## Scope

This PRD covers instance-administrator workflows for discovering,
adding repositories, installing, enabling, disabling, and uninstalling
plugins. Plugin-author workflows and extension-development guidance
are outside this PRD. Plugin updates and CMS updates are covered by a
separate update-management PRD. Direct package uploads, open
multi-publisher marketplaces, and plugin-to-plugin dependencies are out
of scope for the initial release.

## Deferred to TDD

Define which package-level dependency declarations can be represented
and shown to administrators. Plugin packages bundle their Composer
dependencies (ADR 010). Also define repository metadata and package verification,
including key rotation and revocation behavior.

Related technical decisions:

- [ADR 009 — Plugin Architecture](../architecture/adr/009_plugin_architecture.md)
- [ADR 010 — Plugin Package Structure](../architecture/adr/010_plugin_package_structure.md)
- [ADR 013 — Plugin Lifecycle and Dependencies](../architecture/adr/013_plugin_lifecycle_and_dependencies.md)
- [ADR 014 — Package Management Architecture](../architecture/adr/014_package_management_architecture.md)
- [ADR 015 — Update Repository Architecture](../architecture/adr/015_update_repository_architecture.md)
- [ADR 016 — Package Integrity and Signature Verification](../architecture/adr/016_package_integrity_and_signature_verification.md)
- [ADR 018 — Automated Updates and Plugin Migrations](../architecture/adr/018_automated_update_and_plugin_migrations.md)
