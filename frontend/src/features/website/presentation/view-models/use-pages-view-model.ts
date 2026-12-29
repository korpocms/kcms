import { useState } from "react";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import {
  isSlug,
  type NewPage,
  type WebsiteFacade,
  pageStatus,
  slugOf,
  titleIssue,
} from "../../domain/public-api/website-facade";
import type { CreateForm, PagesState } from "../views/pages-view";
import { pagesRead } from "./pages-queries";

/** The new page being entered; its slug follows the title until edited. */
type Draft = { readonly title: string; readonly slug: string | null };

const NOTHING_REFUSED = { title: false, slug: "none" } as const;

/**
 * The state and actions of the page list: every page with its status,
 * and creating one. onCreated gets the ID of the new page.
 */
export function usePagesViewModel(
  facade: WebsiteFacade,
  onCreated: (pageId: string) => void,
) {
  const cache = useReadCache();
  const pages = useRead(pagesRead(facade));
  const [draft, setDraft] = useState<Draft | null>(null);
  const [checked, setChecked] = useState(false);
  const [refused, setRefused] = useState<{
    readonly title: boolean;
    readonly slug: "none" | "invalid" | "taken" | "reserved";
  }>(NOTHING_REFUSED);
  const [notice, setNotice] = useState<CreateForm["notice"]>("none");

  const create = useChange({
    run: (page: NewPage) => facade.create(page),
    onOutcome: (outcome) => {
      switch (outcome.kind) {
        case "created":
          void cache.invalidate(pagesRead(facade).key);
          return;
        case "slugTaken":
          setRefused({ title: false, slug: "taken" });
          return;
        case "slugReserved":
          setRefused({ title: false, slug: "reserved" });
          return;
        case "rejected":
          setRefused({
            title: outcome.fields.includes("title"),
            slug: outcome.fields.includes("slug") ? "invalid" : "none",
          });
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setNotice("failed");
          return;
        default:
          outcome satisfies never;
      }
    },
  });

  const edit = (next: Draft | null) => {
    setDraft(next);
    setRefused(NOTHING_REFUSED);
    setNotice("none");
  };

  const list = ((): PagesState["list"] => {
    switch (pages.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        if (pages.data.length === 0) {
          return { kind: "empty" };
        }
        return {
          kind: "loaded",
          pages: pages.data.map((page) => ({
            id: page.id,
            title: page.title,
            address: `/${page.slug}`,
            place: page.isHomepage ? "homepage" : "page",
            status: pageStatus(page),
            savedAt: page.savedAt,
          })),
        };
    }
  })();

  const createState = ((): PagesState["create"] => {
    if (draft === null) {
      return { kind: "closed" };
    }
    const slug = draft.slug ?? slugOf(draft.title);
    const title = checked ? titleIssue(draft.title) : "none";
    const slugError = checked && !isSlug(slug) ? "invalid" : refused.slug;
    return {
      kind: "open",
      form: {
        title: draft.title,
        titleError: title === "none" && refused.title ? "refused" : title,
        slug,
        slugError,
        notice,
        saveState: create.isRunning ? "pending" : "enabled",
      },
    };
  })();

  return {
    state: { list, create: createState } satisfies PagesState,
    onCreateOpen: () => {
      setChecked(false);
      edit({ title: "", slug: null });
    },
    onCreateClose: () => edit(null),
    onTitleChange: (title: string) =>
      edit({ title, slug: draft?.slug ?? null }),
    onSlugChange: (slug: string) =>
      edit({ title: draft?.title ?? "", slug: slug === "" ? null : slug }),
    onCreate: () => {
      if (draft === null || create.isRunning) {
        return;
      }
      setChecked(true);
      setNotice("none");
      const slug = draft.slug ?? slugOf(draft.title);
      if (titleIssue(draft.title) !== "none" || !isSlug(slug)) {
        return;
      }
      create.start({ title: draft.title, slug }, (outcome) => {
        if (outcome.kind === "created") {
          onCreated(outcome.pageId);
        }
      });
    },
  };
}
