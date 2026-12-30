# ADR 030: Accounts, Login, and Sessions

-   **Number:** 030
-   **Status:** Proposed
-   **Date:** 2026-12-20
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [004_api_and_backend_for_frontend.md](./004_api_and_backend_for_frontend.md);
    [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md);
    [012_plugin_frontend_extension_api.md](./012_plugin_frontend_extension_api.md);
    [021_public_page_rendering_and_seo.md](./021_public_page_rendering_and_seo.md);
    [024_no_loopback_requests.md](./024_no_loopback_requests.md);
    [027_identity_and_permissions.md](./027_identity_and_permissions.md);
    [031_mail.md](./031_mail.md);
    [046_contacts_sync.md](./046_contacts_sync.md)

## Context

ADR 027 assigns accounts and login to the `Access` feature and has
`app` resolve a principal for every request. This ADR defines how
accounts are created, how users log in, and how sessions work.

-   The SPA at `/app/`, the API at `/api/`, and the PHP-rendered pages
    share one origin. Authenticated page previews are rendered by PHP
    (ADR 021), so authentication must work for API requests and PHP pages
    alike.
-   Shared hosting offers only PHP and the database (ADR 005).
-   Browser storage must not hold sensitive data (ARCH-13).
-   New members apply for an account; a person with the right permission
    accepts or rejects the application.

## Decision Drivers

-   Sessions that can be revoked immediately, for example when an account
    is blocked or a password changes.
-   No dependency on host-specific session configuration.
-   Parallel API requests from the SPA must not block each other.
-   Protection against cross-site request forgery and brute force without
    external services.
-   No global state (ADR 026).

## Considered Options

### Option 1: Tokens in browser storage

**Advantages:**

-   Independent of cookies.

**Disadvantages:**

-   Readable by any script after a cross-site scripting flaw, hard to
    revoke, and against ARCH-13.

### Option 2: PHP's built-in sessions

**Advantages:**

-   Built in, familiar from the previous version of the product.

**Disadvantages:**

-   Session files are locked for the duration of a request unless they are
    opened read-only; parallel SPA requests then run one after another.
-   Some hosts delete session files by a system job using the system's
    lifetime, not the application's, which logs users out early unless
    the storage path is changed at runtime.
-   Sessions cannot be found by user, so revoking all sessions of a user
    needs extra bookkeeping.
-   `$_SESSION` is global mutable state.

### Option 3: Own sessions in the database with an HttpOnly cookie

**Advantages:**

-   No locking, deterministic expiry, revocation per session or per user.
-   An ordinary repository behind a port of the `Access` feature.

**Disadvantages:**

-   Timeouts, rotation, and cleanup are our own code. Option 2 needs most
    of them as well.

## Decision

Adopt option 3.

### Accounts through applications

-   There is no self-registration. A prospective member submits an
    application through a form in the SPA, reachable without login
    through a "Sign up" link below the login form.
-   An application contains only first name, last name, and e-mail
    address, all required. Further member data belongs to the members
    feature and is collected once the applicant is a member.
-   The application form is protected against automated submissions by
    rate limiting per IP address and a hidden honeypot field. No external
    CAPTCHA service is used.
-   Applications are listed in the SPA for users holding the
    `Access` permission to review applications. The permission sources
    of ADR 027 decide who holds it, for example administrators, a
    membership status, or an office.
-   **Acceptance** creates the account without a password and, once
    that is committed, sends it an invitation: an e-mail with a
    single-use link to set the password (ADR 031). A failed mail never
    undoes the acceptance; the handler sees what became of it. Using
    the link shows that its owner can read the mail, but no "e-mail
    confirmed" flag is stored.
-   **Rejection** deletes the application, because it contains personal
    data. The applicant is not notified.
-   **Unreviewed applications** expire 90 days after submission and are
    deleted as expiring rows (ADR 033), without notification.

### Passwords

-   Hashed with `password_hash` using Argon2id, which the required
    `sodium` extension provides (ADR 005). There is no fallback
    algorithm. Hashes are upgraded with `password_needs_rehash` on login.
-   Passwords have at least **12 characters** and at most 128, so long
    passphrases with spaces and umlauts fit. There are no composition
    rules and no forced periodic changes. Passwords on a list of common
    and leaked passwords shipped with the core are rejected; no outside
    service is asked (ADR 024).
-   Password reset uses the same single-use link mechanism as account
    activation, with a short validity. The response to a reset request
    does not reveal whether an account exists.
-   Link tokens are random, stored only as hashes, and invalid after use
    or expiry.
-   Links that someone issues for an account, and invitations, are
    valid for **7 days**; reset links the account holder asks for, for
    **1 hour**. Making them configurable is deferred.
-   An account has at most **one live link**. A new link of any kind
    invalidates the older one, also one issued by someone else.
-   An expired activation needs no extra function: the account exists
    without a password, so "Forgot password" sends a reset link that
    sets the first password. The activation mail says so.

### Sessions

-   A session token is 32 bytes from `random_bytes`. The database stores
    only its SHA-256 hash, so a database leak does not yield valid
    sessions.
-   The token travels in a cookie with `HttpOnly`, `Secure`,
    `SameSite=Lax`, `Path=/`, and the `__Host-` name prefix.
-   Login creates a new session; a password change replaces it, which
    prevents session fixation. Permissions are computed for every
    request, so a changed status or office applies without a new
    session.
-   Sessions expire after **1 day of inactivity** and **30 days** at most.
    Both are configurable. The last-activity time is written at most
    every few minutes, not on every request.
-   Logout deletes the session. Users can end all their other sessions.
    Changing a password or blocking an account ends all sessions of that
    user.
-   Sessions, link tokens, and login throttling records are expiring
    rows (ADR 033). A session's expiry moves with its last-activity time
    and never passes its maximum lifetime.
-   Contacts and calendar apps cannot use a session. They log in with a
    password per device, which is valid only for the sync of contacts and
    the calendar (ADR 046).

### Request flow

-   Core `Http` reads and writes cookies; it knows nothing about
    sessions.
-   For every request, `App/Composition` passes the session cookie to the
    `Access` facade, which returns the principal; `app` hands it to core
    `Security` (ADR 027). Without a valid session the principal is
    anonymous.
-   The SPA asks the API for the current session when it loads and shows
    the login when there is none. The login, application, password, and
    application review screens belong to the `Access` feature's frontend.
-   **Return after the login:** the login accepts `next`, the address to
    return to, such as `/app/login?next=/events/2027-01-16-kneipe`.
    The public site's not-found answer links there (ADR 021), and the SPA
    sends a logged-out visitor of any `/app/` address there with that
    address. `next` is accepted only as a local path that starts with a
    single `/`, not `//` or `/\`, and contains no scheme or host;
    anything else is ignored and the login leads to the start page. The
    check runs where the redirect happens, so a crafted link cannot send
    a user to another host after the login.
-   On logout the frontend also clears plugin browser storage (ADR 012).

### Cross-site request forgery

-   `SameSite=Lax` keeps the cookie out of most cross-site requests.
-   In addition, the backend rejects every request whose method is not
    `GET`, `HEAD`, or `OPTIONS` if its `Origin` header is missing or not
    one of the instance's origins.
-   The instance's origins are the `origins` of `config/instance.php`
    (ADR 019), compared with lower-case scheme and host and without the
    default port. While none are stored, the origin the request was sent
    to (scheme and Host header) is the only one accepted. Administrators
    edit them in Konfiguration › Allgemein, which needs
    `association.settings.manage`. Each is an http or https origin
    without a path, the first ("Hauptadresse") needs https unless its
    host is `localhost`, `127.0.0.1`, or `[::1]`, none repeats, and there
    are at most 10. Because a stored list makes the check strict, saving
    a list that leaves out the origin of the saving request is refused:
    it would lock the administrator out. Saving an empty list returns to
    accepting the request's own origin.
-   `GET` requests never change state.

### Brute force

Failed logins and application submissions are counted per account and
per IP address in the database. Repeated failures cause increasing
delays before the next attempt is accepted. Password reset requests are
counted the same way: per IP address with the delays of failed logins,
and per e-mail address with a fixed limit per hour.

### Visitors

-   Login, password reset, and account activation require no permission.
    They only make sense without a session and are protected by
    throttling.
-   Everything else a visitor may do is a permission marked
    `alwaysGranted` in its feature's permission catalog (ADR 027,
    ADR 029); plugins mark theirs through the plugin contract. Every
    principal holds these permissions, anonymous or logged in, so a
    member never has fewer rights than a visitor. They are fixed in code
    and cannot be granted or withdrawn at runtime.
-   Today only submitting an application is always granted. Whether
    applications are open is a setting of the feature that owns them,
    not a permission.
-   Published pages that are not restricted are public by definition and
    need no permission; restricted pages require a permission held
    through a permission source of ADR 027 (ADR 021).

### Out of scope

-   Two-factor authentication and passkeys are not planned.
-   "Stay signed in" is not offered; it can be added later if needed.

## Rationale

Database sessions are the only option that ends a blocked member's
access immediately and that works the same on every host. PHP's built-in
sessions can be made to work with read-only opening and a private storage
path, but they still cannot be revoked per user and rely on global state.

Cookies with `HttpOnly` keep the token away from scripts and serve the
SPA and PHP-rendered previews alike. The `Origin` check together with
`SameSite=Lax` follows the OWASP recommendation and needs no tokens in
the SPA.

Applications instead of self-registration match how student
associations admit members. Setting the password through an e-mail link
after acceptance avoids storing credentials for rejected applicants and
confirms the address.

## Consequences

### Positive Consequences

-   Sessions can be listed and revoked per user.
-   Parallel API requests do not block each other.
-   No host-specific session configuration is involved.

### Negative Consequences / Trade-offs

-   Every authenticated request reads the session from the database.
-   Session handling, throttling, and cleanup are project code.
-   Account creation depends on working e-mail delivery (ADR 031).

### Neutral Consequences

-   The previous product's file-based sessions are not migrated; users log
    in again after switching.

## Implementation Notes

-   Session, link token, application, and throttling data belong to the
    `Access` feature and are created through migrations (ADR 007).
-   The cookies keep `Secure` and the `__Host-` prefix in every
    environment, the local development setup included, so it tests the
    production cookie path.
-   Compare tokens with `hash_equals` after hashing.

### Implementation details

Proposed overnight, pending review:

-   **Wrong credentials:** `v1/access.login` answers `422` with the
    business error code `InvalidCredentials`, not `401`: ADR 032
    reserves `401` for operations that need a session. Unknown
    addresses, wrong passwords, blocked accounts, and accounts without a
    password give the same answer. For unknown accounts a stored dummy
    hash is verified, so the response time is the same too.
-   **Throttling:** five failures per account and per client address
    are free; after the n-th failure the next attempt is accepted
    2^(n-5) seconds later, at most 15 minutes, otherwise `429` with
    `Retry-After`. A successful login clears the account's failures.
    Failures are expiring rows kept for 24 hours, keyed by the SHA-256
    hash of the lower-cased e-mail address as entered, whether or not
    the account exists, and of the client address.
-   **Client address:** only `REMOTE_ADDR`. Proxy headers such as
    `X-Forwarded-For` are never read, because any client can send them.
    Behind a reverse proxy, all clients therefore share one address.
-   **Cookie lifetime:** the session cookie has no `Max-Age` and ends
    with the browser session; the server-side timeouts above apply.
-   **Last activity:** written at most every 5 minutes.
-   **Login identifier:** the e-mail address, stored lower-cased and
    compared case-insensitively.
-   **Administrators:** `access_user.admin_at` records when an account
    became an administrator; NULL means it is none. An administrator
    holds every registered permission, including those of plugins
    installed later. The last active administrator can be neither
    blocked nor lose the flag; the rule is enforced in
    `Access/Domain/Internal` and applies once user administration
    exists. Nobody grants or revokes their own flag or blocks their
    own account, so no administrator locks themself out by mistake;
    the user list says per account whether the caller may change
    either (`canAdminister`), and the API refuses the change with
    `OwnAccount`.
-   **Blocked accounts:** `access_user.blocked_at` records when an
    account was blocked; NULL means it is not.
-   **Expiring tables:** `access_session`, `access_login_attempt`,
    `access_password_link`, and `access_device` (ADR 046) are declared to the expiry job of ADR 033
    through `AccessFacade::expiringTables()`. Reads ignore expired rows, so
    correctness never depends on when the job last ran.
-   **Password links:** `access_password_link` has one row per account,
    keyed by the user ID, so an account has at most one live link; a new
    link replaces the row. A token is 32 bytes from `random_bytes` in
    Base64url, like a session token; the row stores its SHA-256 hash,
    the kind (`activation` for an account without a password, else
    `reset`), who issued it (NULL when the account holder asked for
    it), and its expiry. Reads ignore expired rows and compare hashes
    with `hash_equals`. Unknown, expired, used, and replaced links and
    links of blocked accounts give the same answer. Using a link sets
    the password, deletes the row, ends every session of the account,
    and starts a new session as a login does. A failing database, random
    source, or `config/instance.php` is a typed failure (ADR 037) that
    the API answers with a `500` problem.
-   **Link address:** a link is
    `<first origin>/app/password#<token>`. The first origin of
    `config/instance.php` is the instance's main address; the Host
    header of a request is never used, because any client can set it.
    The token is in the fragment, so browsers send it neither to a
    server nor as a referrer, and the app removes it from the address
    bar at once and posts it to the API. While no origin is configured,
    the API returns the path alone, which the browser that shows the
    link completes with its own origin; such a link cannot be mailed.
    Link mails therefore need the Hauptadresse in Konfiguration ›
    Allgemein.
-   **Issuing links:** issuing a link for an account needs
    `access.passwordLinks.issue`, which implies `access.users.manage`
    and can be granted to groups. A link for an administrator's account
    also needs `access.users.administer`, which only administrators
    hold. A shown link is returned once and never again. Workflows never
    lend `access.passwordLinks.issue` (ARCH-29), so a link is visible
    only to someone who holds the permission. Every issued link is
    logged with the issuer, the account, the kind, and the delivery,
    never with the token or the address.
-   **Mailing links:** link mails go through core Mail (ADR 031) as plain
    text from Latte templates of the Access feature, with times in the
    instance time zone (ADR 038). Mailing needs a mail server and the
    main address; this is checked before a link is issued, so without
    them no link is issued and an older one stays valid. The reasons are
    typed: main address missing, mail not configured, and, after the
    link was issued, not delivered. If the mail of a link issued with
    `access.passwordLinks.issue` fails, the response carries the link
    instead. A shown reset link is announced to the account holder by a
    notice mail without a link; its failure is only logged. The user
    list tells whether links can be mailed now.
-   **Invitations:** `access.users.sendInvitation` mails an account
    without a password, that is not blocked, a new 7-day activation
    link and needs only `access.users.manage`. The outcome is sent,
    failed, or unavailable with its reason. It carries the link only if
    the link was not mailed and the caller really holds
    `access.passwordLinks.issue`, for an administrator's account also
    `access.users.administer`; a delegation never lends either, so the
    registration workflow never sees a link. When links cannot be
    mailed, a link is issued only for such a caller; otherwise nothing
    changes. Each invitation is logged with the account and its status,
    never the token.
-   **Invitation on acceptance:** the Registration feature invites the
    account of an accepted request through its extension port
    `Invitations`, only after the acceptance transaction has committed,
    so a failed mail never rolls it back.
    `AccessRegistrationInvitations` in `App/Workflows` implements it with
    `AccessFacade::sendInvitation` inside a delegation that requires
    `registration.requests.manage` and lends only `access.users.manage`.
    A delegation adds the lent permissions to the caller's own, so the
    outcome carries the link only for a handler who holds
    `access.passwordLinks.issue` themselves. `registration.requests.create`
    answers the outcome in the shape of `access.users.sendInvitation`;
    if no link could be issued at all, the status is failed with the
    reason `notIssued`, and the cause is logged.
    `registration.memberChoices` tells whether invitations can be
    mailed now, from `AccessFacade::linkMailAvailability`, so the
    decision panel warns before accepting.
-   **Reset requests:** `v1/access.passwordReset.request` needs no
    session and answers `200` with an empty object whether or not an
    account exists. Unknown and blocked accounts get no mail; any other
    account, one without a password included, gets a `reset` link
    valid for 1 hour, issued by nobody, which replaces its live link.
    If the link cannot be issued or its mail fails, this is only
    logged. Only failures that do not depend on the address reach the
    caller: without a mail server or main address, `422` with
    `MailUnavailable`, checked first so nothing is counted or issued;
    a failing database before the account is looked up, `500`.
-   **Reset throttling:** reset requests reuse `access_login_attempt`
    with two more kinds. `reset_ip` counts every request per client
    address, keyed and delayed exactly like failed logins (five free,
    then 2^(n-5) seconds, at most 15 minutes, kept 24 hours), so too
    many give `429` with `Retry-After`. `reset` counts every request
    per e-mail address as entered, whether or not the account exists,
    kept for 1 hour; from the fourth request within the hour, the
    address gets the same answer and no mail. Only SHA-256 hashes are
    stored, and neither address is logged. A known address takes
    longer to answer, because its mail is sent during the request;
    this timing difference is accepted for now.
-   **Not yet:** the leaked-password blocklist and configurable
    timeouts follow in later changes.
-   **Safari:** it rejects `Secure` cookies on `http://localhost`, so
    the development setup needs Chrome or Firefox. The app probes on
    start whether the browser keeps a `Secure` `__Host-` cookie. If it
    does not, as in Safari on `http://localhost` or any browser on plain
    HTTP, the setup and the login show a page that names the cause
    instead of a form that cannot succeed. The public pages need no
    cookie and keep working.

## Security Considerations

-   Tokens are never logged and never stored in plain text.
-   The anonymous application endpoint is rate-limited and accepts only
    the fields of the application.
-   Error messages for login and password reset do not reveal whether an
    account exists.
-   All checks run on the server; hiding UI is never access control
    (ADR 004).

## Open Questions

-   [x] Which fields does an application contain? First name, last
    name, and e-mail address; no message.
-   [x] Is a rejected applicant notified, and how long is a rejected
    application kept before deletion, if at all? No notification; a
    rejected application is deleted at once, an unreviewed one after
    90 days.
-   [x] How long are activation and reset links valid? Invitations and
    links issued by someone 7 days, resets the account holder asks for
    1 hour; configurable lifetimes are deferred.
-   [x] Which minimum password length applies? 12 characters, with a
    blocklist of common passwords instead of composition rules.
-   [x] Which permissions do anonymous visitors hold by default
    (ADR 027)? Those marked `alwaysGranted`; today only submitting an
    application.
-   [ ] Applications are to be archived instead of deleted, so an
    archived application can still be accepted later, and acceptance is
    to create a member as well. This section is revised together with
    the applications feature.

## References

-   [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
-   [OWASP Cross-Site Request Forgery Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
-   [PHP password_hash](https://www.php.net/manual/en/function.password-hash.php)
-   027_identity_and_permissions.md
-   031_mail.md

## Revision History

  -----------------------------------------------------------------------
  Date                    Change                  Author
  ----------------------- ----------------------- -----------------------
  2026-12-30              Name the calendar among Project stakeholders
                          what devices sync
  2026-12-24              Refer to the device     Project stakeholders
                          passwords of ADR 046
  2026-12-22              Invite the account of   Project stakeholders
                          an accepted request
                          after the commit; lend
                          only
                          access.users.manage
  2026-12-22              Throttle reset requests Project stakeholders
                          per client and e-mail
                          address with two more
                          login attempt kinds;
                          answer them alike
  2026-12-22              Mail password links     Project stakeholders
                          and invitations; check
                          mail and main address
                          before issuing; link
                          visibility of
                          invitations
  2026-12-22              Edit the origins in     Project stakeholders
                          Konfiguration ›
                          Allgemein; refuse a
                          list without the saving
                          request's origin
  2026-12-22              Define password links:  Project stakeholders
                          one live link per
                          account, lifetimes,
                          address from the first
                          origin with the token
                          in the fragment, the
                          permission to issue
                          them, and no "e-mail
                          confirmed" flag
  2026-12-22              Forbid changing one's   Project stakeholders
                          own administrator flag
                          or block
  2026-12-22              Return to the requested Project stakeholders
                          address after the login
  2026-12-22              Replace the Visitor and Project stakeholders
                          Administrator roles
                          with always-granted
                          permissions and an
                          administrator flag;
                          record block and admin
                          times
  2026-12-21              Require Argon2id; drop  Project stakeholders
                          the bcrypt fallback
  2026-12-21              Mark visitor-grantable  Project stakeholders
                          permissions in the
                          permission catalog
  2026-12-21              Declare the expiring    Project stakeholders
                          tables to the expiry
                          job (proposed
                          overnight, pending
                          review)
  2026-12-21              Block the setup and the Project stakeholders
                          login in browsers that
                          refuse Secure cookies;
                          keep Secure locally
  2026-12-21              Record implementation   Project stakeholders
                          details of login,
                          throttling, and
                          sessions (proposed
                          overnight, pending
                          review)
  2026-12-20              Limit applications to   Project stakeholders
                          name and e-mail; delete
                          rejected applications
                          silently; set link
                          lifetimes and password
                          rules; expire rows
                          through ADR 033
  2026-12-20              Define the Visitor role Project stakeholders
  2026-12-20              Initial proposal        Project stakeholders

  -----------------------------------------------------------------------
