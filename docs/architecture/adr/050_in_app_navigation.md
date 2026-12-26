# ADR 050: In-App Navigation for Links

-   **Number:** 050
-   **Status:** Proposed
-   **Date:** 2026-12-26
-   **Decision makers:** Project stakeholders
-   **Related ADRs:**
    [002_frontend_technology_stack.md](./002_frontend_technology_stack.md);
    [018_automated_update_and_plugin_migrations.md](./018_automated_update_and_plugin_migrations.md);
    [021_public_page_rendering_and_seo.md](./021_public_page_rendering_and_seo.md);
    [034_design_system.md](./034_design_system.md);
    [048_photos.md](./048_photos.md)

## Context

The app at `/app/` is a single-page application with TanStack Router
(ADR 002). Its links, however, are React Aria links of the design system
(ADR 034), which nothing connects to the router. A press on any of them,
such as an entry of the navigation or a card of an album, made the
browser load the whole page again: it started the app anew, asked the
API for the session again, and dropped every list and picture already
loaded. Back and Forward, and buttons that call the router, already
stayed in the page.

Photo uploads now run on across pages and report in a card on every page
(PRD 013). A page load ended them, so the card could not follow the user
to another page.

## Decision Drivers

-   Work in the background, such as uploads, keeps running when the user
    opens another page of the app.
-   Opening a page of the app loads only what that page needs.
-   Public pages, `/content/`, `/feeds/`, `/dav/`, and other sites stay
    page loads: PHP owns them (ADR 021).
-   The design system stays free of the router library (ADR 034).

## Considered Options

### Option 1: Keep page loads

Every link loads the page, as before.

**Advantages:** nothing changes; a page load always runs the newest
release.

**Disadvantages:** each click starts the app anew and loads everything
again; uploads end on every click.

### Option 2: A router link component per link

Replace the design system's links with TanStack Router's `Link` where
they lead into the app.

**Disadvantages:** the design system would import the router library, or
every view would choose between two link components.

### Option 3: React Aria's router connection

React Aria's `RouterProvider` lets its links call a `navigate` function
instead of loading the page. `KcmsUiRoot` takes that function; the app
passes one that hands addresses within `/app/` to the router and loads
every other address as a page.

**Advantages:** every link of the design system moves in place without
any change to it or the views; the design system does not know the
router; the app decides in one place which addresses are its own.

**Disadvantages:** an open tab keeps the release it started with until
the next page load.

## Decision

Option 3.

-   `KcmsUiRoot` takes an optional `navigate: (href: string) => void` and
    passes it to React Aria's `RouterProvider`, which the root may now
    import (ADR 034, ARCH-22). A link that opens elsewhere, in a new tab,
    for a download, or with a modifier key, keeps the browser's
    behaviour.
-   `app/presentation/in-app-navigation.ts` decides: an href that is
    `/app` or starts with `/app/`, `/app?`, or `/app#` goes to the
    router with `router.navigate({ href })`; any other loads as a page.
-   The router starts each page at the top, as a page load does.

## Rationale

The app already is a single-page application; only its links did not
act like one. Connecting them through React Aria keeps the design system
independent of the router and needs no change in any view.

## Consequences

### Positive Consequences

-   Pages of the app open faster: only their own data loads, and lists
    and pictures loaded before stay in the cache.
-   The upload card and its uploads stay when the user opens another
    page (ADR 048, PRD 013).
-   The server answers fewer requests, as the session and the app's code
    are not loaded again on every click.

### Negative Consequences / Trade-offs

-   An open tab runs the release it loaded until the next page load. A
    release that changes the API keeps it working for older clients in
    the meantime, as during the pause of an update (ADR 018).
-   State of the app that should start fresh with every page must be
    reset by the page itself, not by the page load.

### Neutral Consequences

-   Links outside the app behave as before.

## Open Questions

-   Should an open tab learn of a new release, such as from a version in
    an API answer, and load itself again at the next click?

## Revision History

-   2026-12-26: Proposed.
