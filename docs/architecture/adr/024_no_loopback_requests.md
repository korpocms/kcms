# ADR 024: No Loopback Requests

-   **Number:** 024
-   **Status:** Proposed
-   **Date:** 2026-12-07
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [001_application_architecture.md](./001_application_architecture.md);
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [011_plugin_backend_extension_api.md](./011_plugin_backend_extension_api.md);
    [015_update_repository_architecture.md](./015_update_repository_architecture.md);
    [017_application_update_and_rollback_strategy.md](./017_application_update_and_rollback_strategy.md)

## Context

Server-side code sometimes reaches functionality of its own application
by sending an HTTP request back to the same instance, for example to
call its own API, trigger deferred work, or test that the site
responds. These are loopback requests.

On the shared hosting targeted by ADR 005, loopback requests are
harmful:

-   Hosts often limit the number of PHP workers. A request that waits
    for its own loopback request holds one worker while needing
    another. Under load, all workers can end up waiting on each other.
-   PHP's default file-based sessions lock per session. A loopback
    request that carries the caller's session cookie waits for the lock
    its caller holds.
-   A loopback request must either carry credentials or bypass
    authentication, which creates a second authentication path.
-   Each loopback adds HTTP handling, a full application bootstrap, and
    serialization for data that is already available in memory.

The modular architecture in ADR 001 makes all business behavior
available in-process through feature facades. The plugin context in
ADR 011 does the same for plugins.

## Decision Drivers

-   Avoid deadlocks under the worker and session limits of shared
    hosting.
-   Keep one authentication and authorization path per request.
-   Make every capability usable without HTTP from server-side code.
-   Detect violations automatically, including in plugin integrations.

## Considered Options

### Option 1: Allow loopback requests

Server-side code may call any instance endpoint over HTTP.

**Advantages:**

-   Reuses existing endpoints without additional in-process APIs.

**Disadvantages:**

-   Exposes the instance to worker and session deadlocks.
-   Requires credentials or an authentication bypass for internal calls.

### Option 2: Allow loopback requests only for deferred work

Loopback requests may only start asynchronous work, such as scheduled
tasks, without waiting for a response.

**Advantages:**

-   Provides a background-work trigger on hosts without cron.

**Disadvantages:**

-   Still consumes workers and still needs an internal authentication
    path.
-   Depends on host networking and DNS resolving the instance to
    itself, which varies between providers.

### Option 3: Prohibit loopback requests

Everything the instance exposes over HTTP is also available through an
in-process API. Server-side code never sends a request to its own
instance.

**Advantages:**

-   Removes the deadlock and second-authentication risks.
-   Can be enforced with a single network client and a runtime guard.

**Disadvantages:**

-   Deferred work and health checks need triggers that do not use HTTP.
-   In-process APIs must cover everything the HTTP API offers.

## Decision

Server-side code never sends an HTTP request to its own instance. This
applies to core modules, feature modules, `app`, and plugins, during
request handling as well as in scheduled and command-line work.

A loopback request is any request whose target is one of the instance's
own origins, or a loopback or private address that reaches the
instance.

Everything the instance exposes over HTTP is also available in-process:

-   First-party code uses feature facades as defined in ADR 001.
-   Plugins use the plugin context and curated contracts defined in
    ADR 011.

Outgoing HTTP requests to other hosts remain allowed. They go only
through the core networking module, which refuses loopback targets.

The rule covers server-side code only. Requests that a browser makes
to the instance, including requests the SPA makes in response to
earlier responses, are not loopback requests.

### Enforcement

The rule is checked at four levels:

-   **Static rule:** network functions and HTTP client libraries may be
    used only inside the core networking module. Architecture rules
    enforce this as part of `composer analyse`:
    -   The custom PHPStan rule `OnlyNetworkOpensConnections` allows the
        functions that open outgoing connections only in the networking
        module's `Internal` unit: `curl_*`, `fsockopen`, `pfsockopen`,
        `stream_socket_client`, `socket_*`, `get_headers`, and `ftp_*`.
    -   The PHPat rule `OnlyNetworkUsesHttpClients` allows the namespaces
        of HTTP client libraries such as Guzzle or Symfony HttpClient only
        in the same unit.
    -   Only `backend/bootstrap.php`, which the front controllers
        require first, changes stream wrappers. `OnlyNetworkOpensConnections`
        reports `stream_wrapper_register`, its alias
        `stream_register_wrapper`, `stream_wrapper_unregister`, and
        `stream_wrapper_restore` anywhere in `backend/src`; the
        architecture rule `FrontControllersRemoveUrlWrappers` checks at
        runtime that the wrappers stay removed.
    -   The PHPat rule `OnlyMailUsesPhpMailer` allows the PHPMailer
        namespace only in the core `Mail` module's `Internal` unit, and
        `OnlyNetworkOpensConnections` allows `mail` and `mb_send_mail`
        only there. `Mail` is the only other module that opens outgoing
        connections, for SMTP only (ADR 031).
-   **No URL stream wrappers:** the front controllers unregister the
    `http`, `https`, `ftp`, and `ftps` stream wrappers at startup. URLs
    passed to filesystem functions such as `file_get_contents` or
    `fopen` then fail everywhere, in plugins and libraries too. Static
    analysis cannot catch these calls, because the URL is a runtime
    value. The networking module uses cURL, which does not depend on
    stream wrappers. The configuration `allow_url_fopen` cannot be relied
    on, because shared hosting does not allow changing `php.ini`
    (ADR 005).
-   **Client guard:** the core networking module rejects targets that
    resolve to the instance's own origins or to loopback or private
    addresses. Unit tests cover these cases.
-   **Runtime marker:** the core networking module adds a marker header
    to every outgoing request. The front controller rejects incoming
    requests that carry the instance's marker with `508 Loop Detected`
    and logs the event. Integration and end-to-end suites fail on any
    `508` response or logged loopback event.

The static rule is ARCH-12 in the architecture enforcement matrix. The
stream wrapper removal, client guard, and runtime marker are active in
production as well as in tests, so a loopback fails fast instead of
waiting for a deadlock.

## Rationale

Prohibiting loopback requests removes a class of failures that is hard
to reproduce in development and common on constrained hosting. The
modular monolith already exposes its behavior in-process, so the rule
mainly requires that new capabilities are reachable through facades or
plugin contracts before they get an HTTP endpoint.

Combining a static rule with a runtime guard covers both first-party
code, where every source reference can be checked, and plugin code,
which is outside the first-party module graph (ADR 009) but uses the
same network client through the plugin context.

## Consequences

### Positive Consequences

-   No worker or session deadlocks caused by the application calling
    itself.
-   One authentication and authorization path per request.
-   Server-side workflows avoid HTTP and bootstrap overhead.
-   The networking guard also provides the server-side request forgery
    protection required by ADR 015.

### Negative Consequences / Trade-offs

-   Scheduled work, such as update checks (ADR 018 and PRD 003), cannot
    be triggered through a loopback request. It needs real cron where
    available, or must run in-process at the end of an ordinary
    request after the response has been sent.
-   Post-update health checks (ADR 017) cannot request the site over
    HTTP from the server. They must run in-process, or be performed by
    the administrator's browser.
-   Every HTTP capability needs a matching in-process API.

### Neutral Consequences

-   A plugin that calls a network function such as `curl_exec` directly
    bypasses the client guard and the runtime marker. As with the trust
    model in ADR 009, this is detected by plugin-side tooling, not
    prevented by the core. URLs in filesystem functions fail for plugins
    as well, because the stream wrappers are removed.
-   Libraries that fetch URLs through stream wrappers do not work. That
    is intended: they would bypass the networking module.

## Implementation Notes

-   Derive the instance's own origins from installation configuration
    and the current request, and resolve target host names before
    comparing addresses.
-   Use an opaque, per-installation value for the marker header so that
    it does not identify the software or installation to external
    hosts.
-   Log rejected loopback attempts with the calling module or plugin
    where it can be determined, and surface them to administrators.
-   Add test fixtures that prove a loopback through the core client is
    rejected and that a direct network call outside the networking
    module fails the static rule.
-   First implementation (proposed overnight, pending review): the
    marker is the first 32 hexadecimal digits of a SHA-256 hash over
    the data directory and is sent as `X-Kcms-Loop`; a request carrying
    the own marker is answered with `508 Loop Detected`. The core
    client only sends HTTPS requests to public addresses, pins the
    connection to the checked address, and follows at most three
    redirects to the same origin. `network.allowedPrivateHosts` in the
    configuration lists hosts, optionally with port, that may be
    reached over HTTP on private addresses, for local test
    repositories only.

## Security Considerations

The networking guard must resolve host names and check the resolved
addresses, not only the URL text, to prevent DNS-based bypasses. Treat
redirects as new targets and check them again. An external client that
sends a forged marker header only causes its own request to be
rejected.

## Open Questions

-   [x] Which trigger for scheduled work should be supported on hosts
    without cron, and is finishing work after the response
    (`fastcgi_finish_request`) available on the target hosts? Detected
    at runtime: work after the response where available, otherwise a
    background request from the browser, with cron as an optional
    addition (ADR 033).
-   [x] Should post-update health checks run in-process, in the
    administrator's browser, or both? In-process only, in two stages:
    before the switch and in the first request on the new code
    (ADR 017).
-   [x] Which rule ID does the static rule get in the architecture
    enforcement matrix? ARCH-12.

## References

-   [architecture-enforcement.md](../architecture-enforcement.md)
-   001_application_architecture.md
-   005_shared_hosting_deployment_architecture.md
-   009_plugin_architecture.md
-   011_plugin_backend_extension_api.md
-   015_update_repository_architecture.md
-   017_application_update_and_rollback_strategy.md
-   018_automated_update_and_plugin_migrations.md
-   [PHP stream_wrapper_unregister](https://www.php.net/manual/en/function.stream-wrapper-unregister.php)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-21              Record the marker and   Project stakeholders
                          the private host list
                          (proposed overnight,
                          pending review)
  2026-12-20              Run health checks       Project stakeholders
                          in-process only
  2026-12-20              Forbid stream wrapper   Project stakeholders
                          changes in the source
                          tree statically
  2026-12-20              Check with custom       Project stakeholders
                          PHPStan and PHPat rules
  2026-12-20              Refer to ADR 033 for    Project stakeholders
                          scheduled work
  2026-12-20              Allow SMTP in the core  Project stakeholders
                          Mail module
  2026-12-20              Choose the static       Project stakeholders
                          tool; remove URL
                          stream wrappers
  2026-12-07              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
