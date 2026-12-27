# Registration Requests

## Problem to Solve

People who want an account, such as new members, have no way to ask for
one in the CMS. Someone has to collect their e-mail address, name, and
birthday by hand and create the account and the member record in two
places. A public form invites spam, so it needs protection that real
people do not notice.

## Success

A person asks for an account from the login page without help, and an
authorized member turns the request into an account and a member, or
puts it aside, in one step. The new account holder gets an e-mail with
which they set their password and log in.

## Proposed Solution

The login page links to a registration form. Its requests wait on a
management page, where a member with the right permissions creates an
account and a member from a request or archives it. Creating mails the
new account its activation link.

## Solution Details

### Anyone can send a request from the login page

The login page links to the form "Registrieren". It asks for the e-mail
address, first name, last name, and birthday. All four are required; the
birthday must be a real date between 1900 and today. A hidden honeypot
field catches bots: a request that fills it is dropped, but the answer is
the same, so bots learn nothing. The answer never reveals whether an
account with the address exists.

### Pending requests wait on their own management page

The management area has the page "Registrierungen" with every open
request, oldest first. A badge on "Registrierungen" and on "Verwaltung"
shows how many are open, for those who may handle them. It shows the name, the e-mail address, the
birthday, and when the request was sent.

### Creating makes an account with a new or an existing member

Pressing a request opens it in a panel beside the list. "Entscheiden",
the primary button in the panel's footer, opens a dialog that offers
"Neues Mitglied anlegen", the default, "Mit Mitglied verknüpfen" with a
choice of an existing member without an account, for people who are
already in the member list, and "Archivieren". A new member also needs
its first status and the day it takes effect, chosen in the dialog.
Confirming
either of the first two
creates an account without a password, named "first name last name". The account is linked to that
member. Everything happens or nothing does: if a step is refused,
nothing is kept and the request stays pending. If an account has the
e-mail address already, or the chosen member has an account, the page
says so. The account cannot log in until a password is set. Links
between accounts and members can also be set and removed later on the
member page.

### Creating mails the activation link

Once the account and the member are created, the account gets the
activation mail with a link to set its password, valid for 7 days
([PRD 008](008_password_links.md)). The mail goes out only after the
creation is complete: if it fails, the account and the member stay
created, and the request stays accepted.

- **Before confirming:** if no mail can be sent, because the main
  address or the mail server is not set up, the decision dialog warns:
  "Es wird keine E-Mail verschickt: Die Hauptadresse der Seite fehlt."
  or "… Der E-Mail-Versand ist nicht eingerichtet." Creating is still
  possible. Archiving sends no mail and shows no warning.
- **After creating:** a sent mail is confirmed with "Konto angelegt.
  Aktivierungs-E-Mail gesendet (Link gültig bis …)." Otherwise a dialog
  "Konto angelegt" names the reason: no main address, no mail server,
  the mail server did not take the mail, or the link could not be
  created. Whoever holds "Passwort-Links ausstellen" sees the link
  there once, with a copy button and its validity, to pass it on;
  everyone else reads "Ein Administrator kann einen Link ausstellen."
  The account administration can send the invitation again later.

### Archiving puts a request aside

"Archivieren" moves the request out of the open list without creating
anything. The filter menu above the list switches between the open and
the archived requests, the archived ones most recently archived first,
with the date each was archived. It also reverses the order: open
requests by when they were sent, archived ones by when they were
archived. Requests an account was created from stay in the
database but are not listed.

### Restoring opens an archived request again

An archived request shows "Wiederherstellen" at the top right. It needs no confirmation,
since nothing is lost. The request moves back to the open list with its
original submission date, and an account can be created from it or it
can be archived again. Only an archived request can be restored; any
other request is refused with the notice that it no longer exists.

### Handling a request covers its steps

Viewing, creating, archiving, and restoring requests need
`registration.requests.manage`, and nothing else. Accepting creates an
account, creates or links a member, and mails the invitation; holding
the permission to handle requests allows exactly these steps for the
request at hand, so a position such as the Fuchsmajor needs only that
one permission. It does not allow creating accounts or editing members
elsewhere: the user administration and the member page still need their
own permissions. It never grants "Passwort-Links ausstellen": the link of an
invitation that was not mailed shows only to those who hold that
permission themselves.

## Alternative Solutions Considered

- **Requests inside the Access feature:** rejected; creating a member
  belongs to Members, and features never call each other directly.
- **Checking permissions only in the API handlers:** rejected; every
  facade checks its own permissions (ADR 027, ARCH-17). The workflow
  lends the steps their permissions for the one acceptance instead
  (delegation, ADR 027).
- **Requiring the permission of every step:** rejected; whoever handles
  requests would need the permissions to create accounts and members
  and to edit members everywhere, and forgetting one would only show
  as an error when accepting.
- **Undoing a half-done creation by deleting the account:** rejected;
  deleting needs a permission the request handler should not hold. One
  database transaction over both features is atomic instead.

## Scope

- The birthday stays on the request; members have no birthday yet.
- Creating an account mails its activation link. No other mail is
  sent: neither a confirmation of the request nor a notification of
  new requests to those who handle them.
- The form has no throttling beyond the honeypot.

## Deferred to TDD

- Link rules and the invitation on acceptance are recorded in
  [ADR 030](../architecture/adr/030_session_and_login.md); mail
  delivery in [ADR 031](../architecture/adr/031_mail.md).
