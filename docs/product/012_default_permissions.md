# Standardrechte

## Problem to Solve

A user's rights come from the administrator flag, the rights everyone
holds, their status, and the positions they hold (PRD 005). Rights that
every member should have, such as seeing internal events or the photos
of the Verbindung, must therefore be ticked on every status one by one.
A new status starts without them, and nobody notices until a member
complains. Features already promise "a later site setting" for such
rights (PRD 007), and new features such as the photo gallery need the
same: a right that members hold by default, without being visible to
every visitor of the website.

There is deliberately no shortcut "visible to everyone who is logged
in". Every page and action needs a real permission, so that an
administrator can always see and change who may do what.

## Success

Not yet agreed.

## Proposed Solution

The page "Konfiguration" gets a section "Standardrechte": one list of
permissions that every logged-in user holds who has neither left nor
died. Administrators tick them like the "Zusätzliche Rechte" of a status
or a position. A new installation starts with nothing ticked.

## Solution Details

### Who gets the Standardrechte

Every user who is logged in holds the Standardrechte, from their next
page load. They end on the day the user's member left or died, the same
day their status stops granting rights (PRD 005). Visitors who are not
logged in and blocked accounts never hold them; what visitors may do is
fixed by the features, such as seeing public events.

Open: whether accounts without a member, such as a technical
administrator account, also get them. Administrators hold every right
anyway.

### Administrators tick them like the rights of a status

"Konfiguration › Standardrechte" shows the ticked permissions, listed
like the "Zusätzliche Rechte" of a status, with a short text: "Diese
Rechte hat jede angemeldete Person, die weder ausgetreten noch
verstorben ist, zusätzlich zu den Rechten ihres Status und ihrer
Funktionen." "Bearbeiten" opens the same list of every grantable
permission, grouped by area, with included permissions ticked and greyed
out. Permissions only administrators hold, such as managing accounts,
are not offered.

Only administrators change the Standardrechte, as for statuses and
positions.

### Rights add up

The Standardrechte add to the rights of status and positions; no source
takes a right away. To keep a right from someone, it must not be among
the Standardrechte, and must be granted through statuses or positions
instead. Blocking an account remains the only way to take every right
away.

### The user page names the source

The user administration lists "Standardrechte" among the sources of a
user's rights, beside their status and positions, so an administrator
can see where a right comes from.

## Alternative Solutions Considered

-   **A built-in "visible to logged-in users":** a feature would show
    content to every session. Dropped: it is no permission, cannot be
    seen or changed in the user administration, and would include
    those who left.
-   **Defaults fixed in each feature's catalog:** a feature marks a
    permission as held by every member. Dropped: each Verbindung decides
    differently, for example about seeing other members' addresses.
-   **One default list per status:** that is what statuses already are;
    the gap is the rights every member shares.

## Scope

-   One list of Standardrechte for logged-in users who have neither
    left nor died, edited by administrators.
-   Not included: different defaults per group of users, defaults for
    visitors who are not logged in, and taking rights away.

## Deferred to TDD

-   How the Standardrechte enter a user's rights, and where they are
    stored:
    [ADR 047](../architecture/adr/047_default_permissions.md).
