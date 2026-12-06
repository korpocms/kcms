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

## PRD index

- [001 — Block-Based Public Page Editor](001_block_based_public_page_editor.md)
