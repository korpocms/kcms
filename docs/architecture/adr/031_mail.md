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

### Configuration

The settings live in `config/mail.php` of the data directory, written
atomically through core `Configuration`:

-   `host` and `port` of the SMTP server.
-   `encryption`: `none`, `starttls`, or `tls`. `none` is a plain
    connection without even opportunistic STARTTLS.
-   `username` and `password`; an empty user name means no
    authentication.
-   `sender_address`: the address every mail comes from.
-   `batch_size`: the number of recipients per message for mail to many
    recipients, 1 to 500, by default 50.
-   `headers`: a list of `name` and `value`, the global headers below.

Without the file no mail server is configured: `Mailer::isConfigured()`
is false and `Mailer::send()` returns `MailNotSent::NotConfigured`. A development release
(the Docker checkout) without the file falls back to the environment
variables `MAIL_HOST` and `MAIL_PORT`, without authentication or
encryption, like the `DB_*` fallback of the database. The development
and end-to-end environments point them to Mailpit, which catches every
mail; its web UI is <http://localhost:8025/>. Other releases never read
the environment.

The sender's display name is the association's name. `Mail` gets it
through the port `SenderIdentity`, which
`App/Composition/AssociationSenderIdentity` implements with the
unprotected `AssociationFacade::name()` of the `Association` feature. The
name is stored once, in that feature's table `association`, and edited in
the section "Allgemein" of the page "Konfiguration". While no name is
set, mails have no display name and the layout names KCMS. A name that
cannot be read, for example while the database fails, counts as none:
the mail still goes out, and the log records the failure.

A system mail can name a `Reply-To` as well. The contact form of the
public pages (ADR 023) sets it to the visitor, for the same reason that
the writer of a circular is never the sender. It is a checked
`Recipient`, an address and a name without control characters, and is
set only through PHPMailer's `addReplyTo`.

A circular (PRD 010) is also sent from `sender_address`, but under the
name of the member who writes it: `<writer> via <association>`, such
as "Max Muster via Corps Example", or only the writer's name while the
association has none. Its `Reply-To` is the writer's address, so
replies reach them. The writer's own address is never the sender:
the association's mail server is not authorized for the writer's
domain, so SPF, DKIM, and DMARC checks would make mailbox providers
reject or junk the mail, and many SMTP providers refuse a sender other
than the logged-in mailbox. The caller passes the writer's name and
reply address; which address that is belongs to the feature that sends
circulars.

### Settings page and permission

Administrators edit the settings on the page "Konfiguration › Allgemein"
(`/app/configuration/general`), in the section "E-Mail-Versand", which
needs the permission `system.mail.manage` of the `System` feature. The
section "Allgemein" before it, with the association's name and the
instance's addresses, needs `association.settings.manage` of the
`Association` feature. Both permissions are reserved for administrators.
The page is separate from the user's own settings in this browser.

-   The password is write-only: the API never returns it, only whether
    one is stored. Saving without a password keeps the stored one; an
    empty password removes it.
-   "Testmail senden" sends a short mail with the stored settings to the
    caller's own address. If it fails, the page names the step that
    failed, such as connecting or logging in, and the server's reply
    code. Failures carry no text (ADR 037), so the server's own
    explanation is only in the log.

### Global headers

Administrators can add up to 20 headers that every mail carries, for
example `BIMI-Selector: v=BIMI1; s=kcms`. They are set only through
PHPMailer's `addCustomHeader`. Each header is checked when it is saved:

-   The name has 1 to 64 letters, digits, and hyphens.
-   The name is none of the headers the mail module or the mail server
    set, compared case-insensitively: From, To, Cc, Bcc, Reply-To,
    Sender, Subject, Date, Message-ID, Return-Path, MIME-Version,
    Content-Type, Content-Transfer-Encoding, Content-Disposition,
    Received, DKIM-Signature, Authentication-Results.
-   No name appears twice, compared case-insensitively.
-   The value is non-empty UTF-8 of at most 998 bytes without line
    breaks or other control characters.

A refused header or value is reported like an invalid request field
(ADR 032), with the JSON pointer of the field, such as
`/headers/2/name` or `/senderAddress`.
The log records the header names when they change, never their values
or the password.

Headers such as BIMI-Selector only select a record. Sender badges, such
as BIMI logos or Apple's branded mail, appear only when the sending
domain is prepared in DNS: SPF and DKIM, a DMARC policy of `quarantine`
or `reject`, a BIMI record with the logo, and for many mailbox
providers a mark certificate. This work happens at the domain and the
mail provider, not in KCMS.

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
    permission, `circulars.send`, belongs to the feature that sends
    circulars, not to core `Mail`. Administrators grant it through
    statuses and positions (ADR 027), for example to a member status,
    so that every member of it can send one.
-   `Mail` wraps every system mail in a shared plain text layout with
    the instance name and a footer explaining why the recipient receives
    it, filled from the instance settings. Circulars get no layout: they
    are sent exactly as written, without signature or footer, so they
    read like a letter from their writer.
-   **Attachments** are passed with the message as name, media type,
    and content. `Mail` does not limit them; the sending feature does.
    Circulars allow at most 10 attachments with at most 10 MB together,
    or less where PHP's upload limits are lower, and refuse executable
    and script types. The limit is a constant: every batch sends the
    attachments again within one request, and most mailboxes accept
    mail of this size.
-   Adding HTML mail later means an HTML template next to each text
    template, an HTML variant of the layout, and multipart messages. The
    message model and the template mechanism leave room for that.

### Sending

-   Mail is sent synchronously during the request.
-   A message to many recipients is sent with all recipients in BCC, in
    batches of `batch_size` recipients, 50 by default, over one SMTP
    connection. Recipients never see each other's addresses. The batch
    size is a setting because providers limit the recipients per
    message differently. Administrators change it in the section
    "E-Mail-Versand".
-   An address that occurs twice among the recipients receives the
    message once.
-   Sending stops at the first batch that fails; later batches are not
    tried, since a refusing server most likely refuses them as well.
    The result names the recipients that were not reached, so the
    caller can send the same message to exactly them. Batches already
    sent cannot be taken back.
-   Messages to many recipients are not personalized. Personal messages,
    such as activation links, go to one recipient each.
-   There is no queue. The public API is designed so that a queue in the
    database can be added behind it later without changing callers, for
    example if personalized messages to many recipients become necessary.

### Send log

`Mail` records every send in the table `core_mail_send_log`: time,
subject, recipients, outcome, the failed step and reply code of a
failure, and the calling feature. Message bodies are not stored. The log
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

-   `phpmailer/phpmailer` is a backend Composer dependency. Only
    `Mail/Internal/PhpMailerTransport` uses it; it connects with short
    timeouts, since mail is sent during the request, and never echoes
    debug output.
-   Every mail is rendered through `Rendering`: the body template, then
    the shared layout `Mail/Internal/layout.latte` with the sender's name
    and the footer reason.
-   `Mailer::send()` returns its failures as types (ADR 037): the mail
    did not reach the server (not configured, unreadable settings, or a
    template that cannot be rendered), or the server could not be
    reached or refused it, with the failed step and reply code.
-   Tests use a fake SMTP server or a test double of the `Mail` API; they
    never send real mail.
-   The send log is a log like any other: its entries expire after the
    general log retention of **90 days** (ADR 035) and are deleted as
    expiring rows (ADR 033). The retention is configurable.

## Security Considerations

-   SMTP credentials are secrets in persistent configuration and are never
    logged. The API never returns the password. The transport logs the
    server's explanation of a failure without PHPMailer's exception,
    whose trace could hold the password.
-   The encryption `starttls` or `tls` encrypts the connection; `none`
    is meant for local servers such as Mailpit.
-   Header values are set only through PHPMailer's API, never assembled
    from strings, which prevents header injection. This includes the
    writer's name in the sender and the `Reply-To` of circulars, which
    come from member data.
-   The send log holds recipient addresses, which are personal data; its
    retention period limits how long they are kept.

## Open Questions

-   [x] How are mail bodies templated: through core `Rendering` and Latte,
    or as plain composed text? Plain text: Latte text templates for
    system mails, user-written text for circulars.
-   [x] Which batch size is the default? 50 recipients per message,
    configurable from 1 to 500 in the section "E-Mail-Versand".
-   [x] How long is the send log kept? 90 days, the general retention
    for logs.
-   [x] Who may send to all members, and which permission is that?
    Every member by default, through the permission `circulars.send`
    of the feature that sends circulars (PRD 010).

## References

-   [PHPMailer](https://github.com/PHPMailer/PHPMailer)
-   [phpmailer/phpmailer on Packagist](https://packagist.org/packages/phpmailer/phpmailer)
-   [Symfony Mailer on Packagist](https://packagist.org/packages/symfony/mailer)
-   [FSF license list: LGPL 2.1](https://www.gnu.org/licenses/license-list.html#LGPLv2.1)
-   024_no_loopback_requests.md
-   030_session_and_login.md
-   [PRD 010: Rundbrief](../../product/010_circulars.md)

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-29              Add Reply-To to system  Project stakeholders
                          mails for the contact
                          form
  2026-12-22              Send circulars under    Project stakeholders
                          the writer's name with
                          Reply-To, without
                          layout; default batch
                          size 50; stop at the
                          first failed batch
  2026-12-22              Move the settings page  Project stakeholders
                          to Konfiguration ›
                          Allgemein
  2026-12-22              Take the sender name    Project stakeholders
                          from the Association
                          feature
  2026-12-22              Configure mail in       Project stakeholders
                          config/mail.php and on
                          the configuration page;
                          add global headers and
                          the Mailpit fallback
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
