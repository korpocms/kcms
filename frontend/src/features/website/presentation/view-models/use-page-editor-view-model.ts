import { useBlocker } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import {
  newBlock,
  type Page,
  type WebsiteFacade,
  type PublicationOutcome,
  pageStatus,
  type RevisionProblem,
  type SeoTextField,
  titleIssue,
} from "../../domain/public-api/website-facade";
import type { EditorChange, EditorImage } from "../views/editor-field";
import type {
  EditorDialog,
  EditorForm,
  EditorNotice,
  EditorToast,
  PageEditorState,
} from "../views/page-editor-view";
import {
  draftOf,
  editorBlocks,
  isValid,
  moved,
  type PageDraft,
  seoForm,
  withChange,
} from "./page-draft";
import {
  imagesRead,
  navigationRead,
  pageRead,
  pagesRead,
} from "./pages-queries";
import { useAddressChange } from "./use-address-change";
import { useImagePickerViewModel } from "./use-image-picker-view-model";

/**
 * The state and actions of the page editor. Changes stay in the browser
 * until they are saved as the next revision; preview and publishing use
 * the saved one. onDeleted runs once the page is gone.
 */
export function usePageEditorViewModel(
  facade: WebsiteFacade,
  pageId: string,
  onDeleted: () => void,
) {
  const cache = useReadCache();
  const read = pageRead(facade, pageId);
  const loading = useRead(read);
  const page = latestData(loading) ?? null;
  const pages = latestData(useRead(pagesRead(facade))) ?? [];
  const { picker, open } = useImagePickerViewModel(facade);
  const [draft, setDraft] = useState<PageDraft | null>(null);
  const [checked, setChecked] = useState(false);
  const [refused, setRefused] = useState<readonly RevisionProblem[]>([]);
  const [notice, setNotice] = useState<EditorNotice>("none");
  const [dialog, setDialog] = useState<Exclude<EditorDialog, "leave">>("none");
  const [openBlockId, setOpenBlockId] = useState<string | null>(null);
  const [removingBlockId, setRemovingBlockId] = useState<string | null>(null);
  const [toast, setToast] = useState<EditorToast>({ kind: "none" });
  const isDeleted = useRef(false);

  const values = draft ?? (page === null ? null : draftOf(page));

  const show = (shown: EditorToastContent) =>
    setToast({ ...shown, key: crypto.randomUUID() });

  const store = (changed: Partial<Page>) => {
    if (page !== null) {
      cache.set(read, { ...page, ...changed });
    }
    void cache.invalidate(pagesRead(facade).key);
  };

  const save = useChange({
    run: (content: PageDraft) => facade.save({ pageId, ...content }),
    onOutcome: (outcome, content) => {
      switch (outcome.kind) {
        case "saved":
          store({
            title: content.title.trim(),
            blocks: content.blocks,
            seo: content.seo,
            latestRevision: outcome.latestRevision,
          });
          // What was typed while saving stays, on top of the new revision.
          setDraft((current) =>
            current === null || current === content
              ? null
              : { ...current, baseRevision: outcome.latestRevision },
          );
          void cache.invalidate(imagesRead(facade).key);
          setChecked(false);
          setRefused([]);
          setNotice("none");
          show({ kind: "saved" });
          return;
        case "rejected":
          setRefused(outcome.problems);
          setNotice("rejected");
          return;
        case "outdated":
          setNotice("outdated");
          return;
        case "unknownPage":
          setNotice("gone");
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

  const onPublication = (
    outcome: Exclude<PublicationOutcome, { kind: "cancelled" }>,
  ) => {
    setDialog("none");
    switch (outcome.kind) {
      case "changed":
        store({ publishedRevision: outcome.publishedRevision });
        setNotice("none");
        show({
          kind:
            outcome.publishedRevision === null ? "unpublished" : "published",
        });
        return;
      case "unknownPage":
        setNotice("gone");
        return;
      case "homepage":
        store({ isHomepage: true });
        setNotice("homepage");
        return;
      case "serverError":
      case "timeout":
      case "unreachable":
      case "invalidResponse":
        setNotice("publication-failed");
        return;
      default:
        outcome satisfies never;
    }
  };

  const publish = useChange({
    run: (revision: number) => facade.publish(pageId, revision),
    onOutcome: onPublication,
  });

  const unpublish = useChange({
    run: () => facade.unpublish(pageId),
    onOutcome: onPublication,
  });

  const remove = useChange({
    run: () => facade.delete(pageId),
    onOutcome: (outcome) => {
      setDialog("none");
      switch (outcome.kind) {
        case "deleted":
        case "unknownPage":
          isDeleted.current = true;
          void cache.invalidate(pagesRead(facade).key);
          // An entry of the navigation goes with its page.
          void cache.invalidate(navigationRead(facade).key);
          return;
        case "stillPublished":
          setNotice("still-published");
          return;
        case "homepage":
          setNotice("homepage");
          return;
        case "serverError":
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          setNotice("delete-failed");
          return;
        default:
          outcome satisfies never;
      }
    },
  });

  const { address, ...addressActions } = useAddressChange(
    facade,
    page,
    (slug) => {
      store({ slug });
      show({ kind: "moved-page" });
    },
  );

  const isDirty = draft !== null;
  const isBusy = save.isRunning || publish.isRunning || unpublish.isRunning;

  const blocker = useBlocker({
    // Opening the global search only changes the search of the address.
    shouldBlockFn: ({ current, next }) =>
      isDirty && !isDeleted.current && current.pathname !== next.pathname,
    enableBeforeUnload: isDirty,
    withResolver: true,
  });

  const edit = (change: (current: PageDraft) => PageDraft) => {
    if (values === null) {
      return;
    }
    // On the newest draft, so two changes in one event both count.
    setDraft((current) => change(current ?? values));
    setNotice((current) => (current === "outdated" ? current : "none"));
  };

  const formOf = (current: Page, content: PageDraft): EditorForm => {
    const title = checked ? titleIssue(content.title) : "none";
    const blocks = editorBlocks(content, current.blockTypes, checked, refused);
    const open = blocks.find((block) => block.id === openBlockId);
    const removing = blocks.find((block) => block.id === removingBlockId);
    return {
      pageTitle: current.title,
      address: `/${current.slug}`,
      previewHref: `/${current.slug}?view=preview`,
      place: current.isHomepage ? "homepage" : "page",
      status: pageStatus(current),
      title: content.title,
      titleError:
        title === "none" && refused.some((problem) => problem.kind === "title")
          ? "refused"
          : title,
      blocks,
      openBlock:
        open?.kind === "known"
          ? { kind: "open", block: open }
          : { kind: "none" },
      removal:
        removing === undefined
          ? { kind: "none" }
          : { kind: "asked", block: removing },
      blockTypes: current.blockTypes.map(({ type, label }) => ({
        type,
        label,
      })),
      seo: seoForm(content.seo, checked, refused),
      changes: isDirty ? "unsaved" : "none",
      notice,
      saveState: save.isRunning ? "pending" : isDirty ? "enabled" : "disabled",
      publish: publishState(current),
      unpublish:
        !current.canPublish || current.publishedRevision === null
          ? "hidden"
          : current.isHomepage
            ? "homepage"
            : "enabled",
      remove: current.isHomepage
        ? "homepage"
        : current.publishedRevision === null
          ? "enabled"
          : "published",
    };
  };

  const publishState = (current: Page): EditorForm["publish"] => {
    if (!current.canPublish) {
      return "hidden";
    }
    if (publish.isRunning) {
      return "pending";
    }
    return isDirty || isBusy || pageStatus(current) === "published"
      ? "disabled"
      : "enabled";
  };

  const content = ((): PageEditorState["content"] => {
    if (page !== null && values !== null) {
      return { kind: "loaded", form: formOf(page, values) };
    }
    switch (loading.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        return { kind: "missing" };
    }
  })();

  return {
    state: {
      content,
      address,
      dialog: blocker.status === "blocked" ? "leave" : dialog,
      dialogState:
        unpublish.isRunning || remove.isRunning ? "pending" : "enabled",
      toast,
    } satisfies PageEditorState,
    ...addressActions,
    onSeoTextChange: (field: SeoTextField, text: string) => {
      edit((current) => ({
        ...current,
        seo: { ...current.seo, [field]: text },
      }));
      setRefused((all) =>
        all.filter(
          (problem) => problem.kind !== "seo" || problem.field !== field,
        ),
      );
    },
    onSocialImageChange: (image: EditorImage) => {
      edit((current) => ({ ...current, seo: { ...current.seo, image } }));
      setRefused((all) =>
        all.filter(
          (problem) => problem.kind !== "seo" || problem.field !== "image",
        ),
      );
    },
    onIndexingChange: (indexing: "listed" | "hidden") =>
      edit((current) => ({
        ...current,
        seo: { ...current.seo, isIndexed: indexing === "listed" },
      })),
    onTitleChange: (title: string) => {
      edit((current) => ({ ...current, title }));
      setRefused((all) => all.filter((problem) => problem.kind !== "title"));
    },
    pages: pages.map((entry) => ({
      id: entry.id,
      name: `${entry.title} (/${entry.slug})`,
    })),
    picker,
    onPickImage: open,
    onValueChange: (blockId: string, field: string, change: EditorChange) => {
      const types = page?.blockTypes ?? [];
      const addedId = crypto.randomUUID();
      edit((current) =>
        withChange(current, types, blockId, field, change, addedId),
      );
      setRefused((all) =>
        all.filter(
          (problem) =>
            problem.kind !== "field" ||
            problem.blockId !== blockId ||
            problem.path[0] !== field,
        ),
      );
    },
    onAddBlock: (type: string) => {
      const added = page?.blockTypes.find((entry) => entry.type === type);
      if (added !== undefined) {
        const block = newBlock(crypto.randomUUID(), added);
        edit((current) => ({ ...current, blocks: [...current.blocks, block] }));
        setOpenBlockId(block.id);
        show({ kind: "added" });
      }
    },
    onMoveBlock: (id: string, toIndex: number) => {
      edit((current) => moved(current, id, toIndex));
      show({
        kind: "moved",
        position: toIndex + 1,
        count: values?.blocks.length ?? 0,
      });
    },
    onEditBlock: setOpenBlockId,
    onCloseBlock: () => setOpenBlockId(null),
    onAskRemoveBlock: setRemovingBlockId,
    onKeepBlock: () => setRemovingBlockId(null),
    onRemoveBlock: (id: string) => {
      setRemovingBlockId(null);
      setOpenBlockId((open) => (open === id ? null : open));
      edit((current) => ({
        ...current,
        blocks: current.blocks.filter((block) => block.id !== id),
      }));
      setRefused((all) =>
        all.filter(
          (problem) => !("blockId" in problem) || problem.blockId !== id,
        ),
      );
    },
    onSave: () => {
      if (page === null || draft === null || isBusy) {
        return;
      }
      setChecked(true);
      if (!isValid(draft, page.blockTypes)) {
        setNotice("rejected");
        return;
      }
      save.start(draft);
    },
    onPublish: () => {
      if (page !== null && !isDirty && !isBusy) {
        publish.start(page.latestRevision);
      }
    },
    onAsk: setDialog,
    onDialogClose: () => {
      setDialog("none");
      blocker.reset?.();
    },
    onDialogConfirm: () => {
      if (blocker.status === "blocked") {
        blocker.proceed();
        return;
      }
      switch (dialog) {
        case "none":
          return;
        case "discard":
          setDialog("none");
          setDraft(null);
          setChecked(false);
          setRefused([]);
          setNotice("none");
          void cache.invalidate(read.key);
          return;
        case "unpublish":
          unpublish.start();
          return;
        case "delete":
          remove.start(undefined, (outcome) => {
            if (outcome.kind === "deleted" || outcome.kind === "unknownPage") {
              onDeleted();
            }
          });
          return;
      }
    },
  };
}

type EditorToastContent = EditorToast extends infer Toast
  ? Toast extends { readonly key: string }
    ? Omit<Toast, "key">
    : never
  : never;
