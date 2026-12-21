# ADR 031: Mail

-   **Number:** 031
-   **Status:** Proposed
-   **Date:** 2026-12-20
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [019_persistent_installation_storage.md](./019_persistent_installation_storage.md);
    [024_no_loopback_requests.md](./024_no_loopback_requests.md);
    [026_source_layout.md](./026_source_layout.md);
    [030_session_and_login.md](./030_session_and_login.md)

## Context

Sending e-mail is one of the most important capabilities of the product:
messages to all members, account activation and password links
(ADR 030), and notifications. The previous version of the product sent
mail through SMTP with PHPMailer and sent messages to all members in
batches without running into time limits.

The architecture restricts outgoing network access to the core
networking module (ARCH-12, ADR 024). PHP's `mail()` function depends on
the host's configuration and is not reliable across shared hosts.

## Decision Drivers

-   Reliable delivery through the association's own mail provider.
-   No background worker, which shared hosting does not offer (ADR 005).
-   Member addresses stay private in messages to many recipients.
-   Few runtime dependencies.
-   A traceable record of what was sent to whom.

## Considered Options

### Option 1: PHP `mail()`

**Advantages:**

-   No dependency.

**Disadvantages:**

-   Behavior and deliverability depend on the host.

### Option 2: SMTP with Symfony Mailer

**Advantages:**

-   Modern, strictly typed API; failover across several SMTP servers.

**Disadvantages:**

-   Seven additional packages in every release.
-   Asynchronous sending needs a background worker.

### Option 3: SMTP with PHPMailer

**Advantages:**

-   No dependencies beyond standard PHP extensions.
-   Known from the previous version of the product.

**Disadvantages:**

-   Older API with loosely typed properties.

## Decision

Adopt option 3 behind a core module `Mail`.

### Core module `Mail`

-   `Mail` is a PHP core module in the data access layer. It uses
    `Configuration`, `Logging`, `Clock`, `Database`, and `Rendering`.
-   Its public API accepts messages with sender, recipients, subject, a
    plain text body, and attachments, either composed by the caller or
    rendered from a template (see below).
-   PHPMailer is used only in `Mail/Internal`. No other code references
    it.
-   SMTP host, port, encryption, and credentials are configuration in
    persistent storage (ADR 019).

### Content

All mail is plain text for now. HTML mail is out of scope, as in the
previous version of the product, but is expected to be added later.

-   **System mails**, such as activation links, password resets, or
    notifications about new applications, are a readonly state class and
    a Latte template, like the views of ADR 028. The template uses Latte's
    text content type, so no HTML escaping is applied.
-   Sending is triggered by domain logic through a port, for example an
    activation notifier. A `DataAccess` adapter implements the port and
    passes template and state to `Mail`, which renders them through core
    `Rendering`. Templates and state classes live in the feature's
    `DataAccess/Mail/` directory, next to the adapter.
-   **Circulars** to members are written in the SPA as plain text by a
    user with the corresponding permission. They are not templates. The
    permission belongs to the feature that sends circulars, not to core
    `Mail`. Administrators grant it through groups (ADR 027), for example
    to a member status, so that every member can send one.
-   `Mail` wraps every message in a shared plain text layout with the
    instance name and a footer explaining why the recipient receives it,
    filled from the instance settings.
-   Adding HTML mail later means an HTML template next to each text
    template, an HTML variant of the layout, and multipart messages. The
    message model and the template mechanism leave room for that.

### Sending

-   Mail is sent synchronously during the request.
-   A message to many recipients is sent with all recipients in BCC, in
    batches of configurable size, over one SMTP connection. Recipients
    never see each other's addresses.
-   Messages to many recipients are not personalized. Personal messages,
    such as activation links, go to one recipient each.
-   There is no queue. The public API is designed so that a queue in the
    database can be added behind it later without changing callers, for
    example if personalized messages to many recipients become necessary.

### Send log

`Mail` records every send in the database: time, subject, recipients,
outcome, and the calling feature. Message bodies are not stored. The log
shows administrators what was sent to whom and which batches failed.

### Network rule

`Mail` is the second module allowed to open outgoing connections, for
SMTP only. ARCH-12 allows the PHPMailer namespace only in
`Mail/Internal`; everything else in ADR 024 is unchanged.

## Rationale

SMTP through the association's provider is the reliable path on shared
hosting. PHPMailer covers everything needed without further packages,
and only `Mail/Internal` sees its API, so its loose typing stays
contained. Symfony Mailer's advantages, failover and asynchronous
sending, either are rarely needed by one association or require a worker
that shared hosting lacks.

Messages to all members are the same for everyone, so BCC batches need
only a few SMTP transactions. The previous product sent to about 120
members this way without time-limit problems, so a queue is not needed
yet.

## Consequences

### Positive Consequences

-   One place for SMTP configuration, sending, and logging.
-   Member addresses are not exposed to other recipients.
-   No additional runtime packages besides PHPMailer.

### Negative Consequences / Trade-offs

-   A request that sends to many recipients takes several seconds.
-   Without a queue there is no automatic retry; failed batches are shown
    in the send log and must be sent again.
-   ARCH-12 has a second exception.

### Neutral Consequences

-   Deliverability settings such as SPF and DKIM are configured at the
    mail provider, not in the application.

## Implementation Notes

-   Add `phpmailer/phpmailer` to the backend Composer dependencies when
    `Mail` is implemented.
-   Tests use a fake SMTP server or a test double of the `Mail` API; they
    never send real mail.
-   The send log is a log like any other: its entries expire after the
    general log retention of **90 days** (ADR 035) and are deleted as
    expiring rows (ADR 033). The retention is configurable.

## Security Considerations

-   SMTP credentials are secrets in persistent configuration and are never
    logged.
-   Connections use TLS when the provider offers it; the configuration
    can require it.
-   Header values are set only through PHPMailer's API, never assembled
    from strings, which prevents header injection.
-   The send log holds recipient addresses, which are personal data; its
    retention period limits how long they are kept.

## Open Questions

-   [x] How are mail bodies templated: through core `Rendering` and Latte,
    or as plain composed text? Plain text: Latte text templates for
    system mails, user-written text for circulars.
-   [ ] Which batch size is the default? Postponed until circulars to
    many recipients are built; the first development release sends only
    personal mails such as activation links.
-   [x] How long is the send log kept? 90 days, the general retention
    for logs.
-   [x] Who may send to all members, and which permission is that?
    Every member by default, through a permission of the feature that
    sends circulars; its name is defined with that feature.

## References

-   [PHPMailer](https://github.com/PHPMailer/PHPMailer)
-   [phpmailer/phpmailer on Packagist](https://packagist.org/packages/phpmailer/phpmailer)
-   [Symfony Mailer on Packagist](https://packagist.org/packages/symfony/mailer)
-   [FSF license list: LGPL 2.1](https://www.gnu.org/licenses/license-list.html#LGPLv2.1)
-   024_no_loopback_requests.md
-   030_session_and_login.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-22              Grant circulars         Project stakeholders
                          through groups instead
                          of the member role
  2026-12-20              Postpone the default    Project stakeholders
                          batch size; keep the
                          send log 90 days; let
                          members send circulars
  2026-12-20              Render plain text mail  Project stakeholders
                          through Rendering
  2026-12-20              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
