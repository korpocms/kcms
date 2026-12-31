# Product Requirements Documents

Product Requirements Documents (PRDs) describe the user problem, the
intended outcome, and the behavior the product should provide. They
complement Architecture Decision Records (ADRs), which document
technical choices and their consequences.

## Table of Contents

- [Guidelines](#guidelines)
- [PRD index](#prd-index)
- [Template](000_template.md)

## Guidelines

- Give each PRD a focused product capability and a sequential number,
  starting at `001`. Add every PRD to the index below.
- Start with **Problem to Solve**. Describe the users, their current
  experience, and the need before proposing a solution.
- Leave **Success** and **Proposed Solution** empty when first creating
  a PRD. Fill them as outcomes and solution choices are agreed.
- Build **Solution Details** through discussion. Use headings that state
  the resulting user-visible behavior. Put links to mockups and diagrams
  next to the relevant explanation.
- Add alternatives and the reasons for the chosen approach when choices
  are settled. Keep **Scope** to agreed boundaries.
- Put unresolved technical design choices in **Deferred to TDD** and
  link relevant ADRs. Avoid copying detailed architecture into the PRD;
  update or add an ADR when an architectural decision is needed.
- Mark genuinely undecided product behavior as open rather than
  presenting an assumption as an agreement.
- Give one action one flow. When an action can start from several
  places, such as uploading photos from the photo overview and from an
  album, every place opens the same flow with what it already knows
  filled in, such as the album's event. Describe that flow once and
  refer to it, rather than designing a variant per place.
- Show no explaining text by default: no subtitle, hint, or example
  under a title, field, or list. Add one only where something cannot be
  understood or used without it. A search that finds what people type,
  however they write it, needs no hint on how to write it.

## PRD index

- [001 — Block-Based Public Page Editor](001_block_based_public_page_editor.md)
- [002 — Plugin Management for Instance Administrators](002_plugin_management_for_instance_administrators.md) (deferred)
- [003 — Software and Plugin Updates](003_software_and_plugin_updates.md)
- [004 — Backup and Restore](004_backup_and_restore.md)
- [005 — Member Administration](005_member_administration.md)
- [006 — Registration Requests](006_registration_requests.md)
- [007 — Events](007_events.md)
- [008 — Passwort-Links und Zugangshilfe](008_password_links.md)
- [009 — Dateiablage](009_file_sharing.md)
- [010 — Rundbrief](010_circulars.md)
- [011 — Suche](011_search.md)
- [012 — Standardrechte](012_default_permissions.md)
- [013 — Fotos](013_photos.md)
- [014 — Verteiler](014_distribution_lists.md)
- [015 — Korporationen](015_organizations.md)
- [016 — Chargieren](016_chargieren.md)
- [017 — Weitere Mitgliedschaften](017_affiliations.md)
