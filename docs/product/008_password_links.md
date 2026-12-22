# Passwort-Links und Zugangshilfe

## Problem to Solve

An account created from a registration request has no password, so its
owner cannot log in, and nobody can tell them how to get one. Members
who forget their password have no way back in on their own; today
someone with database access would have to help. Administrators who
help a member in person have no safe way to hand over access: they
must never learn or choose the member's password.

## Success

A new member sets their own password from a link and is logged in
without anyone else knowing it. A member who forgot their password gets
back in on their own. Someone with the right permission can hand a
member a link that works once, without learning their password, and
every such link is recorded.

## Proposed Solution

Every way to a password goes through one kind of single-use link to the
page `/app/password`, which sets the password and logs the member in.
Accepting a registration request mails an activation link. The account
administration issues a link for any account, mailed or shown once to
pass on. The login page offers "Passwort vergessen?", which mails a
reset link. An account has at most one live link at a time.

## Solution Details

### One page sets the password from a link

A link has the form `https://<main address>/app/password#<token>`. The
token sits in the fragment, so browsers never send it to a server or
in a referrer; the page removes it from the address bar as soon as it
opens. The main address is the first origin the installation is
configured with, never the address a request happened to use.

Administrators set the main address by hand in Konfiguration ›
Allgemein, in the field "Hauptadresse": the address members use to open
KCMS, such as `https://verbindung.example`. It needs https unless KCMS
runs on the administrator's own machine. "Weitere Adressen" lists other
addresses under which KCMS is reached, such as an old domain. Once
addresses are entered, KCMS accepts changes only through them, so a list
without the address the administrator is using is refused. While the
main address is empty, links cannot be mailed: invitations and
"Passwort vergessen" report that mail is unavailable because the
Hauptadresse is missing, while a link shown in the account
administration still works, because the browser that shows it completes
the address. Nothing is issued while a link cannot be mailed, so an
older link stays valid.

The page checks the link without using it up and shows "Passwort
festlegen für <Name> (<E-Mail-Adresse>)". Its heading is "Willkommen –
lege dein Passwort fest" for an account without a password and "Neues
Passwort festlegen" otherwise. There is one password field, with
"Passwort anzeigen" to show it in plain text, and the rule of 12 to 128
characters is shown below it and checked while typing. There is no
strength meter. Saving sets the password, ends every session of the
account, logs the member in with a new session, and opens the overview.

A link that is unknown, expired, already used, replaced by a newer
one, or belongs to a blocked account shows one message: "Dieser Link
ist abgelaufen oder wurde schon verwendet", with "Neuen Link
anfordern", which leads to the form "Passwort vergessen"
(`/app/password/forgot`).

### Links work once and only the newest counts

- A link is used up when the password is set with it.
- An account has at most one live link. A new link of any kind cancels
  the older one, also one an administrator issued.
- A link that someone issues for an account and an invitation are valid
  for 7 days, a reset link the member asked for for 1 hour.
- The current password stays valid until a reset link is used.
- Only a hash of each link is stored, so a link can be shown only
  once, when it is issued.
- Using a link does not mark the e-mail address as confirmed; there is
  no such flag.

### Accepting a registration request sends an invitation

After an account is created from a registration request, an activation
link goes by e-mail to its address. If the mail cannot be sent, the
account stays created, and the handler sees a warning with the reason.
If e-mail is not set up, the decision panel says so before the request
is accepted, and accepting is still possible. Whoever holds
"Passwort-Links ausstellen" sees the link in the warning to pass it on;
everyone else reads "Ein Administrator kann einen Link ausstellen."

### The account administration issues links

The accounts page shows "Einladung offen" for accounts without a
password. Those who manage accounts can send "Einladung erneut senden"
for such an account unless it is blocked; a dialog asks first, as the
new link cancels the older one. Afterwards it shows the outcome:

- **Gesendet:** the invitation is on its way, with the date until which
  the link is valid.
- **Nicht gesendet:** why, in plain words: the Hauptadresse is missing,
  e-mail is not set up, or the mail server could not be reached or
  refused the mail. Whoever holds "Passwort-Links ausstellen" (for an
  administrator's account: an administrator) sees the link in a field
  with "Kopieren" to pass it on; everyone else reads "Ein Administrator
  kann einen Link ausstellen." While links cannot be mailed at all, a
  link is created only for those who may see it; for anyone else
  nothing changes.

"Passwort-Link erstellen" is shown to those who hold
"Passwort-Links ausstellen" (`access.passwordLinks.issue`), which
includes managing accounts. It opens a dialog with two choices:

- **Per E-Mail senden**, the default. It is not available while e-mail
  is not set up or the Hauptadresse is missing, and the dialog says
  which. Afterwards the dialog confirms the mail with the date until
  which the link is valid. If the mail fails, the link is shown instead,
  with the reason, to pass it on.
- **Link anzeigen** shows the link once in a field with "Kopieren" and
  "Gültig bis <Datum>, nur einmal verwendbar", to pass it on in person.

The kind follows the account: an activation link for an account
without a password, a reset link otherwise. A link for an
administrator's account can be issued only by an administrator. The
permission can be granted to groups, such as a position, but a
workflow never lends it: handling registration requests does not
allow seeing links. Every issued link is logged with who issued it,
for which account, its kind, and how it was delivered, never the link
itself.

When a reset link is shown instead of mailed, the member gets a notice
by e-mail that a link was created for their account, by whom and when,
that their password stays valid until the link is used, and to contact
an administrator if they did not expect it. The notice contains no link.

### Members who forgot their password get a link themselves

Next to the button of the login page, "Passwort vergessen?" leads to the
form "Passwort vergessen" (`/app/password/forgot`), which asks only for
the e-mail address. The field starts empty: the address typed on the
login page is not carried over, because it would have to travel in the
page address and end up in the browser history and server logs.

The answer is always the same, whether or not an account exists: "Wenn
ein Konto mit dieser Adresse existiert, haben wir dir einen Link
geschickt. Er ist eine Stunde gültig.", with a hint to check the spam
folder and to ask an administrator otherwise, and a link back to the
login. Unknown and blocked accounts get no mail. An account without a
password gets a reset link as well, which sets its first password. If
the link cannot be issued or its mail fails, this is only logged; the
member sees the same answer.

While e-mail is not set up, either because no mail server is configured
or because the Hauptadresse is missing, the form answers
"Passwort-Zurücksetzen per E-Mail ist nicht eingerichtet. Wende dich an
einen Administrator." and nothing is issued, so an older link stays
valid.

An address gets at most 3 reset mails per hour; further requests are
answered the same way and send nothing. Requests from one client
address are delayed like failed logins: after five requests within a
day, the form asks to wait, such as "Zu viele Anfragen. Bitte versuche
es in 32 Sekunden erneut."

### Mails are short plain text

All mails are plain text, address the member with "du", greet them with
their display name, and give times in the instance's time zone, by
default Europe/Berlin.

- **Activation**, "Dein Konto bei <Verbindung>" ("KCMS" while the
  association has no name): "Hallo <Name>, dein Konto wurde angelegt.
  Lege über diesen Link dein Passwort fest:", the link, "Der Link gilt
  bis zum <Datum> um <Uhrzeit> Uhr und lässt sich nur einmal verwenden.
  Danach meldest du dich mit dieser E-Mail-Adresse an: <E-Mail>", and
  that an expired link is replaced at
  `<Hauptadresse>/app/password/forgot`.
- **Reset**, "Passwort zurücksetzen": "Hallo <Name>, lege über diesen
  Link ein neues Passwort fest:", the link, its validity as above, and
  "Falls du das nicht angefordert hast, ignoriere diese Mail. Dein
  Passwort bleibt unverändert."
- **Notice**, "Ein Link für dein Konto wurde erstellt": "<Name des
  Ausstellers> hat am <Datum> um <Uhrzeit> Uhr einen Link zum
  Zurücksetzen deines Passworts erstellt. Dein bisheriges Passwort gilt
  weiter, bis der Link verwendet wird. Falls du das nicht erwartet hast,
  wende dich an einen Administrator der Verbindung." It contains no
  link.

Each mail ends with the association's name and why the member receives
it, such as "Du erhältst diese E-Mail, weil für dich ein Konto angelegt
wurde."

## Alternative Solutions Considered

- **Administrators set a password for the member:** rejected; the
  administrator would know it, and members would rarely change it.
- **The token as a query parameter:** rejected; it would reach server
  logs and referrers. The fragment stays in the browser.
- **The address of the request as the link's address:** rejected; any
  client can send any Host header, so a mail could lead elsewhere.
- **Several live links per account:** rejected; a newer link replacing
  the older one makes "send it again" safe and leaves only one link to
  worry about.
- **Showing links to everyone who manages accounts:** rejected; a shown
  link lets its holder take over the account, so it needs its own
  permission, which a workflow never lends.

## Scope

- Activation on acceptance, the dialog in the account administration,
  "Einladung erneut senden", "Passwort vergessen", and the password page.
- Deferred:
  - the association's name as a required step of the setup wizard
    ("Name der Verbindung im Setup-Assistenten")
  - recording the main address automatically during setup
    ("Hauptadresse automatisch beim Setup erfassen")
  - "Passwort ändern" for a logged-in member
  - a page with the log of sent mails
  - notifications to handlers about new registration requests
  - HTML mails
  - a blocklist of common and leaked passwords
  - configurable link lifetimes
  - an administrators' contact address in mails

## Deferred to TDD

- Link rules, storage, and throttling are recorded in
  [ADR 030](../architecture/adr/030_session_and_login.md).
- Mail delivery and its settings are recorded in
  [ADR 031](../architecture/adr/031_mail.md).
