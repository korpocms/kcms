# Rundbrief

## Problem to Solve

An association regularly writes to groups of its members: the
Semesterprogramm to everyone, an invitation to the Alte Herren, a
reminder to the Füchse. Without this in KCMS, the person who writes has
to collect the addresses of the right members from elsewhere, keep
them current as statuses change and members leave, and hide the
recipients from each other. Addresses go missing or are exposed, and
whoever writes depends on someone who has the list.

The previous version of the product had a "Rundbrief" page for this.
Its recipient selection did not fit the association's needs well;
recipients are now chosen by status or from a Verteiler (PRD 014).

## Success

A member with the permission writes a plain text Rundbrief with
attachments, picks the statuses or the Verteiler it goes to, sees a
plausible number of recipients before sending, and sends it in one
step. Recipients get it from the association's address with the
writer's name, can reply to the writer, and never see each other's
addresses. If sending stops
halfway, the writer knows who did not get it and can send to them.

## Proposed Solution

A top-level page "Rundbrief" lets whoever holds the permission
"Rundbriefe senden" write a subject, a plain text message, and up to
10 attachments, and send it either to a selection of statuses or to
one Verteiler (PRD 014). A
confirmation names the number of people. KCMS sends the Rundbrief
through the association's mail server in BCC batches, from the
association's address under the writer's name, with replies going to
the writer. Nothing but the send log is kept.

## Solution Details

### One permission allows writing to every status and Verteiler

The permission "Rundbriefe senden" (`circulars.send`) allows sending a
Rundbrief to members of any status and to every Verteiler. Its
description in the rights dialog says so: "Erlaubt, Rundbriefe per
E-Mail an ausgewählte Status oder einen Verteiler zu senden."
Administrators grant it to statuses and positions like any other
permission (PRD 005), for example to every Bursch. There are no
permissions per status or Verteiler; this is the intended final model,
not a first step.

Whoever lacks the permission does not see the navigation entry, and
the server refuses sending.

### The page "Rundbrief" is a top-level entry

"Rundbrief" is an entry of its own in the navigation at
`/app/circulars`, not part of "Verwaltung": writing to members is
something members do, not maintenance of data. The page shows, from
top to bottom:

- **Empfänger:** a switch between "An Status" and "An einen
  Verteiler", and below it the choices of that mode, each with its
  number of members.
- **Absender:** "Max Muster via Corps Example · Antworten an
  max@example.org", so the writer sees in advance how the mail
  appears and where replies go.
- **Betreff** and **Nachricht:** a text field and a plain text area.
- **Anhänge:** "Datei wählen" and the list of the files added so far,
  each with name, size, and a button to remove it, and the total, such
  as "3,2 MB von 10 MB".
- **"Rundbrief senden"**.

The Rundbrief exists only in the open page until it is sent. There is
no draft on the server; closing the page loses what was written.

### Recipients are chosen by status or from one Verteiler

The writer chooses one of two modes; nothing is combined across them:

- **An Status:** a checkbox per member status, in the order of the
  statuses, such as "17 Bursch aktiv". Several can be chosen. A member
  receives the Rundbrief when their current status is among the chosen
  ones, whatever Verteiler they left.
- **An einen Verteiler:** a choice of exactly one Verteiler, sorted by
  name, such as "90 Bierkasse". A member receives the Rundbrief when
  they are on it (PRD 014).

Each mode keeps its choice while the writer switches; the Rundbrief
goes to the choice of the mode that is shown. The page opens with "An
Status".

Well-kept Verteiler could make the status mode unnecessary. It stays
because Verteiler need people who maintain them, and a status is
always current.

Membership counts as on the day of sending: a status change entered
for a later date does not count yet. Members who have left or died
never receive it.

People who are not members of the association, such as partners or
friends of the association, are reached by giving them a status
without permissions, as PRD 005 already does with "Damenflor" and
"Verkehrsgast".

The number next to each status or Verteiler counts its current
members. A member has exactly one current status, so the numbers of
the chosen statuses add up without counting anyone twice. The number is
meant to be
plausible, not exact: members without an address are included, and it
is not checked again when sending.

### Each recipient gets the mail at one address

A recipient's address is the e-mail address in the contact section of
their profile, or, without one, the login address of the account linked
to them. Members with neither are skipped and named in the result. An
address that two members share receives the Rundbrief once.

The writer receives the Rundbrief only if they are among the
recipients, like every other member. There is no extra copy.

### The mail comes from the association under the writer's name

The mail is sent from the association's configured sender address with
the display name "<writer> via <association>", such as "Max Muster via
Corps Example". Replies go to the writer: the reply address is the
e-mail address in the contact section of their profile, or, without
one, their login address. The writer's name is the first and last name
of their member, or the account's name for an account without a
member.

The writer's own address is never the sender, because mail providers
reject or file as spam mail that the association's mail server sends
in the name of another domain.

### The mail contains exactly what was written

The Rundbrief is plain text and is sent as written: subject, message,
and attachments, without a signature, footer, or unsubscribe link added
by KCMS. Formatting with Markdown follows later.

### Attachments stay below 10 MB in total

A Rundbrief carries at most 10 attachments with at most 10 MB together.
The limit is a constant: most mailboxes accept mails of this size, and
every batch sends the attachments again within one request. If PHP on
the host allows less, the page uses that lower limit.

The page checks each file as soon as it is chosen and refuses one that
would exceed the number or the total size, with the reason, before
anything is uploaded. Executable and script files, such as `.exe`,
`.bat`, `.cmd`, `.com`, `.scr`, `.js`, `.vbs`, `.ps1`, `.msi`, and
`.jar`, are refused. The server checks all of this again when sending.
Larger files belong in the file storage, linked from the message, once
it exists.

### A confirmation names the number of people

"Rundbrief senden" opens a confirmation that repeats the essentials:

> **Rundbrief senden?**
> An 23 Personen (Bursch aktiv, Bursch inaktiv).
> Absender: Max Muster via Corps Example · Antworten an max@example.org
> Betreff: Einladung zum Stiftungsfest · 2 Anhänge (3,2 MB)
>
> [Abbrechen] [An 23 Personen senden]

For a Verteiler the line names it instead, such as "An 90 Personen
(Verteiler Bierkasse)." The button repeats the number instead of a
plain "OK".

Sending is not possible without a chosen status or Verteiler, a subject,
or a message; the button says what is missing. While mail sending is not
set up, the page says so, as the registration requests do (PRD 006), and
does not offer sending.

### The mail goes out in batches with hidden recipients

KCMS sends the Rundbrief to all recipients in BCC, in batches of 50
recipients by default, over one connection to the mail server.
Administrators change the batch size in "Konfiguration › Allgemein ›
E-Mail-Versand", because mail providers limit the recipients per
message differently. Recipients never see each other's addresses.

After sending, the page confirms "Rundbrief an 67 Personen gesendet."
and names the members skipped for lack of an address, if any. The form
is then emptied.

### A failed batch stops sending, and the rest can be sent again

If the mail server refuses a batch or cannot be reached, KCMS stops and
sends no further batches. Batches already sent cannot be taken back.
The result says what happened, such as "An 100 von 150 Personen
gesendet. 50 Personen haben den Rundbrief nicht erhalten: Der
Mailserver hat abgelehnt (SMTP 452).", and lists the names of those who
did not get it, never their addresses.

The form keeps the subject, message, and attachments, and "An die
übrigen 50 senden" sends the same Rundbrief to exactly those members.
Leaving the page before that warns that the Rundbrief has not reached
everyone.

### Without an answer, the writer checks before sending again

If the server does not answer in time or the connection breaks, the
Rundbrief may have been sent all the same. The page says so and asks the
writer to check before sending it again, such as with a recipient or, if
they were among the recipients, in their own inbox. It is never sent
again automatically.

### Only the send log remembers a Rundbrief

KCMS keeps no copy and no list of sent Rundbriefe. The send log of the
mail module records, for administrators, the time, subject, recipients,
and outcome of each batch, without the message, for 90 days (ADR 031).
Writers see their Rundbrief in their own inbox if they were among the
recipients.

## Alternative Solutions Considered

-   **The writer's own address as sender.** Rejected: SPF, DKIM, and
    DMARC make mail providers reject or junk it, and many SMTP providers
    refuse a sender other than the mailbox.
-   **A permission per status or Verteiler.** Rejected: one permission
    is enough for the association's trust model and keeps the rights
    dialog simple.
-   **A draft on the server with attachments uploaded at once.**
    Rejected for now: it would survive a closed page and check each file
    alone, but needs a draft table, uploads, and expiry. The size check
    in the page covers the request limit; a draft can be added later
    without changing the page.
-   **A list of sent Rundbriefe or an archive for members.** Rejected:
    not needed for the baseline, and an archive with attachments needs
    file storage.
-   **A footer explaining why the recipient gets the mail.** Rejected:
    the Rundbrief should read like a letter from the writer.
-   **Combining statuses with Verteiler, or several Verteiler.**
    Rejected: a Rundbrief to a list always goes to a single one, and
    the rules of a Verteiler already include the statuses it needs. Two
    modes keep the number and the meaning of a choice obvious.
-   **Refusing to send when the number of recipients changed after the
    confirmation.** Rejected: writers check whether the number is
    plausible, not whether it is exact, and cannot verify it anyway.

## Scope

-   In scope: the page "Rundbrief", the permission, recipients by
    status or from one Verteiler, attachments up to 10 MB, the
    confirmation, BCC batches with the configurable batch size, and
    sending the rest after a failed batch.
-   Defined in PRD 014: Verteiler, their rules, and how members join
    and leave them.
-   Deferred:
    -   Markdown in the message, and HTML mail
    -   drafts on the server
    -   a list or archive of sent Rundbriefe
    -   links to files in the file storage instead of attachments
    -   personalized mails, such as a drinks bill per person

## Deferred to TDD

-   Sender, reply address, batches, attachments, and the send log are
    recorded in [ADR 031](../architecture/adr/031_mail.md).
-   The feature cut: the circulars feature needs members by status,
    the members of a Verteiler, and their addresses from the Verteiler,
    members, and accounts features, which it may not use directly
    (ADR 001, ADR 027).
-   The permission and its grant through statuses and positions:
    [ADR 027](../architecture/adr/027_identity_and_permissions.md).
