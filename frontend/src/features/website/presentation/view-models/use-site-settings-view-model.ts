import { useState } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  SiteSettings,
  WebsiteFacade,
} from "../../domain/public-api/website-facade";
import type { SavedToast } from "../views/site-parts";
import type {
  SiteSettingsForm,
  SiteSettingsState,
} from "../views/site-settings-view";
import { PAGE_READS, pagesRead, siteSettingsRead } from "./pages-queries";
import { useLeaveGuard } from "./use-leave-guard";

const NOTHING_REFUSED = { homepage: false, contactEmail: false } as const;

/**
 * The state and actions of the settings of the public site, which are
 * saved together and take effect at once.
 */
export function useSiteSettingsViewModel(facade: WebsiteFacade) {
  const cache = useReadCache();
  const settings = useRead(siteSettingsRead(facade));
  const pages = useRead(pagesRead(facade));
  const [draft, setDraft] = useState<SiteSettings | null>(null);
  const [refused, setRefused] = useState<{
    readonly homepage: boolean;
    readonly contactEmail: boolean;
  }>(NOTHING_REFUSED);
  const [notice, setNotice] = useState<SiteSettingsForm["notice"]>("none");
  const [toast, setToast] = useState<SavedToast>({ kind: "none" });
  const guard = useLeaveGuard(draft !== null);

  const stored = latestData(settings);
  const published = latestData(pages)?.filter(
    (page) => page.publishedRevision !== null,
  );
  const values = draft ?? stored;

  const save = useChange({
    run: (changed: SiteSettings) =>
      facade.saveSettings({
        ...changed,
        contactEmail: changed.contactEmail?.trim() || null,
      }),
    onOutcome: async (outcome, changed) => {
      switch (outcome.kind) {
        case "saved":
          await Promise.all([
            cache.invalidate(siteSettingsRead(facade).key),
            cache.invalidate(pagesRead(facade).key),
            cache.invalidate(PAGE_READS),
          ]);
          setDraft((current) => (current === changed ? null : current));
          setToast({ kind: "saved", key: crypto.randomUUID() });
          return;
        case "rejected":
          setRefused({
            homepage: outcome.fields.includes("homepage"),
            contactEmail: outcome.fields.includes("contactEmail"),
          });
          return;
        case "homepageNotPublished":
          setRefused({ homepage: true, contactEmail: false });
          await cache.invalidate(pagesRead(facade).key);
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setNotice("save-failed");
          return;
        default:
          outcome satisfies never;
      }
    },
  });

  const edit = (change: Partial<SiteSettings>) => {
    if (values !== undefined) {
      setDraft((current) => ({ ...(current ?? values), ...change }));
      setRefused(NOTHING_REFUSED);
      setNotice("none");
    }
  };

  const content = ((): SiteSettingsState["content"] => {
    if (
      values !== undefined &&
      stored !== undefined &&
      published !== undefined
    ) {
      return {
        kind: "loaded",
        form: {
          homepage:
            published.length === 0
              ? { kind: "no-pages" }
              : {
                  kind: "choice",
                  pageId: values.homepageId ?? "",
                  pages: published.map(({ id, title }) => ({ id, title })),
                  error: refused.homepage ? "not-published" : "none",
                  none: stored.homepageId === null ? "offered" : "gone",
                },
          contactEmail: values.contactEmail ?? "",
          contactEmailError: refused.contactEmail ? "invalid" : "none",
          notice,
          saveState: save.isRunning
            ? "pending"
            : draft === null
              ? "disabled"
              : "enabled",
        },
      };
    }
    return settings.kind === "failed" || pages.kind === "failed"
      ? { kind: "failed" }
      : { kind: "loading" };
  })();

  return {
    state: {
      content,
      leaveDialog: guard.leaveDialog,
      toast,
    } satisfies SiteSettingsState,
    onLeave: guard.onLeave,
    onStay: guard.onStay,
    onHomepageChange: (pageId: string) =>
      edit({ homepageId: pageId === "" ? null : pageId }),
    onContactEmailChange: (contactEmail: string) => edit({ contactEmail }),
    onSave: () => {
      if (draft !== null && !save.isRunning) {
        setNotice("none");
        save.start(draft);
      }
    },
  };
}
