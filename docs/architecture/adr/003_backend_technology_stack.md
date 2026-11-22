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

**Advantages:** - B - r - o - a - d -\
- h - o - s - t - i - n - g -\
- a - v - a - i - l - a - b - i - l - i - t - y - ; -\
- m - a - t - u - r - e -\
- e - c - o - s - y - s - t - e - m - ; -\
- w - o - r - k - s -\
- w - i - t - h -\
- F - a - s - t - C - G - I - .

**Disadvantages:** - R - u - n - t - i - m - e -\
- a - n - d -\
- f - r - a - m - e - w - o - r - k -\
- c - o - n - v - e - n - t - i - o - n - s -\
- m - u - s - t -\
- b - e -\
- s - e - l - e - c - t - e - d -\
- a - n - d -\
- d - o - c - u - m - e - n - t - e - d - .

### Option 2: Go backend

Deploy a compiled Go service alongside the frontend.

**Advantages:** - S - t - r - o - n - g -\
- c - o - n - c - u - r - r - e - n - c - y -\
- a - n - d -\
- a -\
- f - a - m - i - l - i - a - r -\
- B - F - F -\
- p - a - t - t - e - r - n -\
- i - n -\
- s - o - m - e -\
- e - n - v - i - r - o - n - m - e - n - t - s - .

**Disadvantages:** - U - s - u - a - l - l - y -\
- r - e - q - u - i - r - e - s -\
- a -\
- p - e - r - s - i - s - t - e - n - t -\
- p - r - o - c - e - s - s -\
- a - n - d -\
- h - o - s - t - i - n - g -\
- c - a - p - a - b - i - l - i - t - i - e - s -\
- b - e - y - o - n - d -\
- b - a - s - i - c -\
- P - H - P -\
- s - h - a - r - e - d -\
- h - o - s - t - i - n - g - .

### Option 3: Node.js backend

Run a Node server for API and frontend delivery.

**Advantages:** - S - h - a - r - e - d -\
- l - a - n - g - u - a - g - e -\
- e - c - o - s - y - s - t - e - m -\
- w - i - t - h -\
- R - e - a - c - t - .

**Disadvantages:** - R - e - q - u - i - r - e - s -\
- a -\
- N - o - d - e -\
- r - u - n - t - i - m - e - / - p - r - o - c - e - s - s -\
- m - a - n - a - g - e - r -\
- a - n - d -\
- i - s -\
- a -\
- p - o - o - r - e - r -\
- f - i - t -\
- f - o - r -\
- t - h - e -\
- t - a - r - g - e - t -\
- h - o - s - t - i - n - g -\
- m - o - d - e - l - .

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

-   [ ] What minimum PHP version will be supported?
-   [ ] Will the project use a full-stack framework or a smaller set of
    libraries?

## References

-   004_api_and_backend_for_frontend.md
-   006_database_abstraction_and_orm.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-11-22              Initial proposal based  Project stakeholders
                          on project ideation     

  -----------------------------------------------------------------------
