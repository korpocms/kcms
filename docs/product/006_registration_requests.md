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
puts it aside, in one step.

## Proposed Solution

The login page links to a registration form. Its requests wait on a
management page, where a member with the right permissions creates an
account and a member from a request or archives it.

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

"Entscheiden" at the top right of a request opens a panel, like the
review panel of a pull request on GitHub. It offers "Neues Mitglied
anlegen", the default, "Mit Mitglied verknüpfen" with a choice of an
existing member without an account, for people who are already in the
member list, and "Archivieren". Confirming either of the first two
creates an account without a password, named "first name last name". The account is linked to that
member. Everything happens or nothing does: if a step is refused,
nothing is kept and the request stays pending. If an account has the
e-mail address already, or the chosen member has an account, the page
says so. The account cannot log in until a password is set. Links
between accounts and members can also be set and removed later on the
member page.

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
account and creates or links a member; holding the permission to
handle requests allows exactly these steps for the request at hand, so
a position such as the Fuchsmajor needs only that one permission. It
does not allow creating accounts or editing members elsewhere: the
user administration and the member page still need their own
permissions.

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
- No e-mail is sent: neither a confirmation nor an invitation to set a
  password.
- The form has no throttling beyond the honeypot.

## Deferred to TDD

- How the password of a created account is set (ADR 031).
