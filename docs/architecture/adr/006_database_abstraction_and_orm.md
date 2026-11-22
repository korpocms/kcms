# ADR 006: Database Abstraction and ORM

-   **Number:** 006
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [003_backend_technology_stack.md](./003_backend_technology_stack.md);
    [007_database_schema_and_migrations.md](./007_database_schema_and_migrations.md)

## Context

Application and plugin code should not contain ad hoc MySQL access or
depend directly on PDO query handling. Persistence should be abstracted
and integrated with entity mapping and schema evolution.

## Decision Drivers

-   Avoid hand-written SQL in ordinary application workflows.
-   Use a mature PHP persistence ecosystem.
-   Keep database access testable and centralized.
-   Leave room for possible additional database platforms without
    promising full portability.

## Considered Options

### Option 1: Doctrine DBAL and Doctrine ORM

Use DBAL for database abstraction and ORM for entity persistence.

**Advantages:** - M - a - t - u - r - e -\
- P - H - P -\
- e - c - o - s - y - s - t - e - m - ; -\
- r - e - p - o - s - i - t - o - r - y - / - e - n - t - i - t - y -\
- p - a - t - t - e - r - n - s - ; -\
- i - n - t - e - g - r - a - t - i - o - n -\
- w - i - t - h -\
- D - o - c - t - r - i - n - e -\
- M - i - g - r - a - t - i - o - n - s - .

**Disadvantages:** - L - e - a - r - n - i - n - g -\
- c - u - r - v - e -\
- a - n - d -\
- O - R - M -\
- c - o - n - f - i - g - u - r - a - t - i - o - n -\
- c - o - m - p - l - e - x - i - t - y - ; -\
- s - o - m - e -\
- q - u - e - r - i - e - s -\
- m - a - y -\
- s - t - i - l - l -\
- n - e - e - d -\
- p - l - a - t - f - o - r - m - - - s - p - e - c - i - f - i - c -\
- S - Q - L - .

### Option 2: PDO directly

Use PHP's built-in database abstraction with hand-written queries.

**Advantages:** - S - m - a - l - l -\
- d - e - p - e - n - d - e - n - c - y -\
- f - o - o - t - p - r - i - n - t -\
- a - n - d -\
- d - i - r - e - c - t -\
- c - o - n - t - r - o - l - .

**Disadvantages:** - A - p - p - l - i - c - a - t - i - o - n -\
- c - o - d - e -\
- o - w - n - s -\
- S - Q - L - , -\
- m - a - p - p - i - n - g - , -\
- a - n - d -\
- m - i - g - r - a - t - i - o - n -\
- c - o - o - r - d - i - n - a - t - i - o - n - .

### Option 3: Laravel Eloquent

Use Laravel's ORM and schema migration ecosystem.

**Advantages:** - D - e - v - e - l - o - p - e - r - - - f - r - i -
e - n - d - l - y -\
- c - o - n - v - e - n - t - i - o - n - s -\
- a - n - d -\
- i - n - t - e - g - r - a - t - e - d -\
- t - o - o - l - i - n - g - .

**Disadvantages:** - M - a - y -\
- p - u - l - l -\
- t - h - e -\
- p - r - o - j - e - c - t -\
- t - o - w - a - r - d -\
- b - r - o - a - d - e - r -\
- L - a - r - a - v - e - l -\
- f - r - a - m - e - w - o - r - k -\
- c - o - n - v - e - n - t - i - o - n - s - .

## Decision

Provisionally select Doctrine DBAL, Doctrine ORM, and Doctrine
Migrations as the persistence stack. Application services should use
repositories and domain/application abstractions rather than issuing
database queries directly. This choice remains subject to a technical
proof of concept before implementation is finalized.

## Rationale

Doctrine provides the requested abstraction, object mapping, and
migration tooling while allowing the project to retain its own modular
application architecture.

## Consequences

### Positive Consequences

-   Centralized persistence implementation.
-   Entity and repository-oriented application code.
-   Mature migration tooling and multiple database platform support.

### Negative Consequences / Trade-offs

-   Additional dependency and configuration complexity.
-   ORM abstractions do not eliminate all SQL or database-specific
    behavior.

### Neutral Consequences

-   Initial official database support is expected to focus on
    MySQL/MariaDB; portability to other platforms is not guaranteed
    merely by using DBAL.

## Implementation Notes

Define repository interfaces at appropriate application/domain
boundaries and provide Doctrine-backed implementations. Avoid exposing
EntityManager throughout the entire codebase. Use DBAL for
infrastructure-level queries where ORM is not appropriate.

## Security Considerations

Use parameter binding through the persistence layer, least-privilege
database credentials, and careful handling of entity serialization to
avoid exposing private fields.

## Open Questions

-   [ ] Which Doctrine major versions and PHP versions will be
    supported?
-   [ ] Should repositories return domain objects, ORM entities, or
    dedicated read models?

## References

-   007_database_schema_and_migrations.md
-   008_plugin_database_ownership.md
-   https://www.doctrine-project.org/projects/doctrine-orm/en/current/

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
