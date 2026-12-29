import { useState } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import {
  type NavigationProblem,
  type NavigationTarget,
  navigationProblems,
  type WebsiteFacade,
} from "../../domain/public-api/website-facade";
import type { NavigationForm, NavigationState } from "../views/navigation-view";
import type { SavedToast } from "../views/site-parts";
import {
  type DraftEntry,
  movedEntry,
  navigationRows,
} from "./navigation-draft";
import { navigationRead, pagesRead } from "./pages-queries";
import { useLeaveGuard } from "./use-leave-guard";

/** The most entries the API takes. */
const MAX_ENTRIES = 50;

/**
 * The state and actions of the editor of the navigation. Changes stay in
 * the browser until they are saved together, and then show at once.
 */
export function useNavigationViewModel(facade: WebsiteFacade) {
  const cache = useReadCache();
  const navigation = useRead(navigationRead(facade));
  const pages = useRead(pagesRead(facade));
  const [draft, setDraft] = useState<readonly DraftEntry[] | null>(null);
  const [checked, setChecked] = useState(false);
  const [refused, setRefused] = useState<readonly NavigationProblem[]>([]);
  const [notice, setNotice] = useState<NavigationForm["notice"]>("none");
  const [toast, setToast] = useState<SavedToast>({ kind: "none" });
  const guard = useLeaveGuard(draft !== null);

  const stored = latestData(navigation);
  const loadedPages = latestData(pages);
  const entries =
    draft ??
    stored?.map((entry, index) => ({ ...entry, id: String(index) })) ??
    null;

  const save = useChange({
    run: (changed: readonly DraftEntry[]) =>
      facade.saveNavigation(
        changed.map(({ label, target }) => ({ label, target })),
      ),
    onOutcome: async (outcome, changed) => {
      switch (outcome.kind) {
        case "saved":
          await cache.invalidate(navigationRead(facade).key);
          // What was typed while saving stays.
          setDraft((current) => (current === changed ? null : current));
          setChecked(false);
          setToast({ kind: "saved", key: crypto.randomUUID() });
          return;
        case "rejected":
          setRefused(outcome.problems);
          setNotice("rejected");
          return;
        case "unknownPage":
          // The list then shows which entry lost its page.
          setNotice("rejected");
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

  const edit = (
    change: (current: readonly DraftEntry[]) => readonly DraftEntry[],
  ) => {
    if (entries !== null) {
      setDraft((current) => change(current ?? entries));
      setRefused([]);
      setNotice("none");
    }
  };

  const add = (label: string, target: NavigationTarget) =>
    edit((current) => [...current, { id: crypto.randomUUID(), label, target }]);

  const content = ((): NavigationState["content"] => {
    if (entries !== null && loadedPages !== undefined) {
      return {
        kind: "loaded",
        form: {
          entries: navigationRows(entries, loadedPages, checked, refused),
          pages: loadedPages.map(({ id, title }) => ({ id, title })),
          add: entries.length < MAX_ENTRIES ? "enabled" : "full",
          notice,
          saveState: save.isRunning
            ? "pending"
            : draft === null
              ? "disabled"
              : "enabled",
        },
      };
    }
    return navigation.kind === "failed" || pages.kind === "failed"
      ? { kind: "failed" }
      : { kind: "loading" };
  })();

  return {
    state: {
      content,
      leaveDialog: guard.leaveDialog,
      toast,
    } satisfies NavigationState,
    onLeave: guard.onLeave,
    onStay: guard.onStay,
    onLabelChange: (id: string, label: string) =>
      edit((current) =>
        current.map((entry) => (entry.id === id ? { ...entry, label } : entry)),
      ),
    onUrlChange: (id: string, url: string) =>
      edit((current) =>
        current.map((entry) =>
          entry.id === id
            ? { ...entry, target: { kind: "external", url } }
            : entry,
        ),
      ),
    onAddPage: (pageId: string) =>
      add(loadedPages?.find((page) => page.id === pageId)?.title ?? "", {
        kind: "page",
        pageId,
      }),
    onAddExternal: () => add("", { kind: "external", url: "https://" }),
    onMove: (id: string, toIndex: number) =>
      edit((current) => movedEntry(current, id, toIndex)),
    onRemove: (id: string) =>
      edit((current) => current.filter((entry) => entry.id !== id)),
    onSave: () => {
      if (draft === null || save.isRunning) {
        return;
      }
      setChecked(true);
      if (navigationProblems(draft).length > 0) {
        setNotice("rejected");
        return;
      }
      setNotice("none");
      save.start(draft);
    },
  };
}
