# ADR 051: Client-Side Request Queue

-   **Number:** 051
-   **Status:** Proposed
-   **Date:** 2026-12-29
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [018_automated_update_and_plugin_migrations.md](./018_automated_update_and_plugin_migrations.md);
    [032_rpc_api_conventions.md](./032_rpc_api_conventions.md);
    [037_typed_failures_instead_of_exceptions.md](./037_typed_failures_instead_of_exceptions.md);
    [041_content_delivery_entry.md](./041_content_delivery_entry.md);
    [045_performance_measurement.md](./045_performance_measurement.md)

## Context

Shared hosts run only a few PHP processes for an installation, often
about five (ADR 005, ADR 045). One browser tab can ask for far more at
once: a member list with a photo per row sends up to 100 requests. They
take every process, so other users wait, and the host may answer with
errors of its own.

Requests also had no time limit, could not be cancelled, and were
repeated only while an update paused the installation (ADR 018). A lost
connection failed at once, and a request that hung kept its page loading
forever.

## Decision Drivers

-   One user must not take all PHP processes of a small host.
-   What the user waits for goes before what the page loads on the side.
-   Short disturbances heal without the user noticing.
-   An operation that must not run twice is never sent twice.
-   No long-running process and no server configuration beyond
    `.htaccess` (ADR 005).

## Considered Options

### Option 1: A request queue in the client

The network module of the app runs only a few requests at once and lets
the others wait in the browser.

**Advantages:**

-   A waiting request costs the server nothing.
-   The client knows what matters most and can order the requests.
-   Works on every host.

**Disadvantages:**

-   Limits each tab, not each user or the installation.
-   Only the app keeps to it; it is no protection against abuse.

### Option 2: A limit per session in the backend

The backend counts the running requests of a session and refuses more
than its share.

**Advantages:**

-   Holds for all tabs of a user and for every client.

**Disadvantages:**

-   A refused request has already taken a PHP process.
-   Counting needs shared state that survives crashed requests.
-   The client needs the queue anyway to handle the refusals.

Deferred: it can be added next to the queue if several tabs turn out to
be a problem.

### Option 3: A circuit breaker in the client

After several failures the client stops sending requests for a while.

**Disadvantages:**

-   The pause of an update (ADR 018) answers every request with `503`
    and would open the circuit, although waiting a few seconds is all it
    takes.
-   With few parallel requests and few retries, there is no flood of
    requests left to stop.

Rejected.

### Option 4: Limits of Apache

Modules such as `mod_qos` or `mod_ratelimit` limit connections.

**Disadvantages:**

-   Shared hosts rarely offer them, and `.htaccess` cannot rely on them.
-   They know neither sessions nor priorities.

Rejected.

## Decision

Adopt option 1.

### The queue

-   All requests of a tab, of the RPC client and the file client alike,
    go through one queue in `frontend/src/core/network`.
-   The waiting request with the highest priority goes next, equal ones
    in the order they came. A priority is an integer, so further levels
    need no new mechanism:

| Priority | Value | Used for |
| --- | --- | --- |
| `Default` | `0` | Every request without another priority. |
| `Transfer` | `-10` | Uploads and downloads. |
| `Background` | `-20` | What nobody waits for: member photos, the occurrences of events, and triggers of scheduled work. |

-   A request holds its slot only while it runs, never while it waits for
    a retry or for the end of an update pause.
-   Uploads and downloads count like every other request. The network
    module reports when one of them holds a slot while a request of
    priority `Default` or higher has waited for over a second, so the app
    can explain the delay. Background requests are allowed to wait.

### The limit

-   The app starts with 2 parallel requests.
-   The backend tells the app its limit with the session. It derives the
    limit from the worker limit of ADR 045:
    `max(1, min(workers, floor(log2(workers))))`, and 2 when no worker
    limit is set. Visitors who are not signed in always get 2.
-   A new limit applies at once. A lower one does not interrupt running
    requests.

| Workers | Parallel requests per tab |
| --- | --- |
| not set | 2 |
| 1 to 3 | 1 |
| 4 to 7 | 2 |
| 8 to 15 | 3 |
| 16 to 31 | 4 |
| 32 to 63 | 5 |
| 64, the highest worker limit | 6 |

### Timeouts

-   A request ends after **10 seconds** without a complete answer. The
    time starts when the request gets its slot, not while it waits.
-   Uploads and downloads have no limit unless their call sets one.
-   Operations that take longer set their own: sending a circular 120
    seconds, looking for updates and starting one 60 seconds, triggering
    scheduled work 45 seconds, operations that send a single mail 30 seconds, and
    configuring the database and migrating during setup 60 seconds.
-   After a timeout the outcome is unknown: the server may have handled
    the request. It is a failure of its own, apart from a request the app
    cancelled.

### Retries

A failed request is sent again once, unless its call says otherwise:

| Result | Sent again |
| --- | --- |
| Timeout, connection failed | yes |
| `408`, `429`, `502`, `503`, `504` | yes |
| Any other error with the header `X-Is-Retryable: true` | yes |
| Everything else, and requests the app cancelled | no |

-   The delay is 500 ms, doubled with every further retry, plus up to
    100 ms at random, so that many clients do not return at the same
    moment.
-   A longer `Retry-After` replaces the delay. Above 10 seconds the
    request is not repeated.
-   **`X-Is-Retryable`** (ADR 032) says that the request changed nothing.
-   **Operations that must not run twice** are called with no retries,
    such as sending mail, creating records, and uploads. This wins over
    the header.
-   **Update pause:** a `503` with `Retry-After` means that an update
    pauses the installation and the request was not handled (ADR 018). The
    client waits for `Retry-After`, at most 10 seconds, up to 5 times.
    This is always safe, so it also applies to operations without
    retries and does not count as one.
-   **Showing the pause:** a call with `returnsUpdatePause` gets this
    `503` back at once. Only the Updates page needs it, for its requests
    while it follows an update, as it shows the pause and asks again
    anyway (ADR 018).

### Cancellation

-   A read can be cancelled. A request that still waits is then never
    sent; a running one is aborted.
-   When a new request makes an older one obsolete, such as in a search,
    the older one is cancelled.
-   Changes are never cancelled: the server may already have handled
    them.

### Results

The clients never reject. They return the data or a failure with a
`kind` (ADR 037): `serverError`, `timeout`, `unreachable`,
`invalidResponse`, or `cancelled`. The types live in the core module
`result`, so ports and models can use them.

## Rationale

Only the client can keep a request from taking a PHP process, because
the server has to start one to refuse it. The logarithm leaves room for
several users at once on small hosts and still grows on larger ones.

Repeating only what is safe, and only once, heals a dropped connection
without adding load to a host that is already slow. The operations that
must not run twice are few and known by name, so they opt out instead of
every other operation opting in.

## Consequences

### Positive Consequences

-   A page with many pictures no longer blocks other users.
-   What the user opened loads before pictures and uploads.
-   No request stays open forever, and short disturbances heal.

### Negative Consequences / Trade-offs

-   Pages with many requests load more slowly for a single user on a
    host that would have had free processes.
-   Several tabs or devices of a user each have their own limit.
-   Whoever adds an operation must decide whether it may run twice.

### Neutral Consequences

-   Pictures and links that the browser itself loads from `/content/`
    (ADR 041) do not go through the queue.

## Implementation Notes

-   `createNetwork()` in `core/network` returns the RPC client, the file
    client, the function that sets the limit, and the notice about
    transfers. `app/composition` creates it once.
-   Each gateway sets the options of its operations where it calls them.

## Security Considerations

The queue is no protection: a client can ignore it. Throttling of
sign-ins (ADR 030) and permission checks stay in the backend. The limit
sent to the app reveals only a rough size of the host, and only to
signed-in users.

## Open Questions

-   [ ] Do several tabs of one user need a limit in the backend
    (option 2)?

## References

-   [RFC 9110: Retry-After](https://www.rfc-editor.org/rfc/rfc9110#field.retry-after)
-   018_automated_update_and_plugin_migrations.md
-   032_rpc_api_conventions.md
-   037_typed_failures_instead_of_exceptions.md
-   045_performance_measurement.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-29              Initial proposal        Project stakeholders

  2026-12-29              Background requests     Project stakeholders
                          do not count for the
                          notice about transfers

  2026-12-29              Every feature takes the Project stakeholders
                          results, so the
                          throwing wrappers are
                          gone; complete the
                          table of limits

  2026-12-31              Return the pause of an  Project stakeholders
                          update to calls that show
                          it; name the timeouts of
                          updates

  -----------------------------------------------------------------------
