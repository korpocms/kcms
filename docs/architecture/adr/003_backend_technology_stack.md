# ADR 003: Backend Technology Stack

-   **Number:** 003
-   **Status:** Proposed
-   **Date:** 2026-11-22
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md)

## Context

The backend must expose a JSON API to the React SPA, run on PHP shared
hosting through a web server integration such as FastCGI, and support a
modular application and plugin system.

## Decision Drivers

-   Run on widely available PHP hosting.
-   Avoid requiring a long-running application server process.
-   Support mature package and dependency management.
-   Provide clear separation between HTTP, application logic, and
    persistence.

## Considered Options

### Option 1: PHP application using Composer and a conventional HTTP entry point

Use PHP as the backend runtime, Composer for dependencies, and a front
controller/API.

**Advantages:**

-   Broad hosting availability.
-   Mature ecosystem.
-   Works with FastCGI.

**Disadvantages:**

-   Runtime and framework conventions must be selected and documented.

### Option 2: Go backend

Deploy a compiled Go service alongside the frontend.

**Advantages:**

-   Strong concurrency and a familiar BFF pattern in some environments.

**Disadvantages:**

-   Usually requires a persistent process and hosting capabilities
    beyond basic PHP shared hosting.

### Option 3: Node.js backend

Run a Node server for API and frontend delivery.

**Advantages:**

-   Shared language ecosystem with React.

**Disadvantages:**

-   Requires a Node runtime/process manager and is a poorer fit for the
    target hosting model.

## Decision

Use PHP as the backend runtime, with Composer for dependency management
and a conventional HTTP front controller exposing a JSON API. The
backend must be compatible with PHP-FPM/FastCGI-style hosting and must
not depend on a permanently running PHP application process.

## Rationale

PHP is directly supported by the target low-cost hosting environment and
is sufficient for the expected workload. A structured application can
provide maintainability without requiring a larger runtime platform.

## Consequences

### Positive Consequences

-   Compatible with common shared hosting packages.
-   No always-running application process is required.
-   Large ecosystem for database access, HTTP, and security.

### Negative Consequences / Trade-offs

-   Execution and background-work capabilities vary by hosting provider.
-   Long-running jobs may require cron or a hosting-specific
    alternative.

### Neutral Consequences

-   The minimum supported PHP version and framework/library choices must
    be fixed before implementation.

## Implementation Notes

Use Composer and PSR-compatible conventions where practical. Route API
requests through a front controller. Keep controllers focused on HTTP
concerns and put workflows in application services. Use cron-compatible
jobs for scheduled work when available.

## Security Considerations

Use maintained dependencies, validate all request input, protect
state-changing requests against CSRF where cookie authentication is
used, and keep secrets outside publicly accessible directories.

## Open Questions

-   [x] What minimum PHP version will be supported? PHP 8.5, as required
    by the backend's Composer configuration and checked by PHPStan.
-   [x] Will the project use a full-stack framework or a smaller set of
    libraries? A smaller set of libraries behind core modules, wired by
    hand (ADRs 026, 028, and 031).

## References

-   004_api_and_backend_for_frontend.md
-   006_database_abstraction_and_orm.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-20              Close the PHP version   Project stakeholders
                          and framework questions
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
