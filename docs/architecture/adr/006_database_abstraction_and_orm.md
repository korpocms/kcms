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

**Advantages:**

-   Mature PHP ecosystem.
-   Repository/entity patterns.
-   Integration with Doctrine Migrations.

**Disadvantages:**

-   Learning curve and ORM configuration complexity.
-   Some queries may still need platform-specific SQL.

### Option 2: PDO directly

Use PHP's built-in database abstraction with hand-written queries.

**Advantages:**

-   Small dependency footprint and direct control.

**Disadvantages:**

-   Application code owns SQL, mapping, and migration coordination.

### Option 3: Laravel Eloquent

Use Laravel's ORM and schema migration ecosystem.

**Advantages:**

-   Developer-friendly conventions and integrated tooling.

**Disadvantages:**

-   May pull the project toward broader Laravel framework conventions.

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

-   [ ] Which Doctrine major versions will be supported? The PHP version
    is 8.5 (ADR 003).
-   [x] Should repositories return domain objects, ORM entities, or
    dedicated read models? Domain objects: repositories are ports in a
    feature's `Domain/Ports` and use the internal domain model from
    `Domain/Model` (ADR 026). ORM entities, if any, never leave
    `DataAccess`.
-   [ ] Does the ORM add value when `DataAccess` adapters map rows to
    read-only domain models anyway, or are DBAL and Doctrine Migrations
    enough? To be answered by the proof of concept.

## References

-   007_database_schema_and_migrations.md
-   008_plugin_database_ownership.md
-   https://www.doctrine-project.org/projects/doctrine-orm/en/current/

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-20              Return domain models    Project stakeholders
                          from repositories;
                          question the ORM
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
