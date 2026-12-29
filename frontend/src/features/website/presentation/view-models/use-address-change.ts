import { useState } from "react";
import { useChange } from "../../../../core/query/public-api/use-change";
import {
  isSlug,
  type Page,
  type WebsiteFacade,
} from "../../domain/public-api/website-facade";
import type { AddressActions, AddressState } from "../views/address-section";
import type { SlugError } from "../views/slug-error";

/**
 * The state and actions of the dialog that moves a page to another
 * address. It works on its own, apart from the content being edited.
 * onChanged gets the new slug.
 */
export function useAddressChange(
  facade: WebsiteFacade,
  page: Page | null,
  onChanged: (slug: string) => void,
): AddressActions & { readonly address: AddressState } {
  const [slug, setSlug] = useState<string | null>(null);
  const [slugError, setSlugError] = useState<SlugError>("none");
  const [notice, setNotice] = useState<"none" | "failed" | "gone">("none");

  const change = useChange({
    run: (input: { pageId: string; slug: string }) =>
      facade.changeSlug(input.pageId, input.slug),
    onOutcome: (outcome, input) => {
      switch (outcome.kind) {
        case "changed":
          setSlug(null);
          onChanged(input.slug);
          return;
        case "slugInvalid":
          setSlugError("invalid");
          return;
        case "slugTaken":
          setSlugError("taken");
          return;
        case "slugReserved":
          setSlugError("reserved");
          return;
        case "unknownPage":
          setNotice("gone");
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

  const edit = (next: string | null) => {
    setSlug(next);
    setSlugError("none");
    setNotice("none");
  };

  return {
    address: {
      address: `/${page?.slug ?? ""}`,
      change:
        page !== null && (page.publishedRevision === null || page.canPublish)
          ? "enabled"
          : "hidden",
      dialog:
        page === null || slug === null
          ? { kind: "closed" }
          : {
              kind: "open",
              slug,
              slugError,
              oldAddress:
                page.publishedRevision === null ? "unknown" : "public",
              notice,
              saveState: change.isRunning
                ? "pending"
                : slug.trim() === page.slug
                  ? "disabled"
                  : "enabled",
            },
    },
    onAddressOpen: () => edit(page?.slug ?? null),
    onAddressClose: () => edit(null),
    onAddressChange: edit,
    onAddressSave: () => {
      if (page === null || slug === null || change.isRunning) {
        return;
      }
      const wanted = slug.trim();
      if (wanted === page.slug) {
        return;
      }
      if (!isSlug(wanted)) {
        setSlugError("invalid");
        return;
      }
      setNotice("none");
      change.start({ pageId: page.id, slug: wanted });
    },
  };
}
