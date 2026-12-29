import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createWebsiteAssembly } from "../internal/assembly/website-assembly";
import {
  type FieldIssue,
  fieldIssue,
  isSlug,
  newBlock,
  type PageStatus,
  pageStatus,
  slugOf,
  type TitleIssue,
  titleIssue,
  withAllValues,
} from "../internal/page-rules";
import type {
  Block,
  BlockType,
  CreatePageOutcome,
  DeletePageOutcome,
  Field,
  FieldValue,
  NewPage,
  Page,
  PageSummary,
  PublicationOutcome,
  RevisionDraft,
  RevisionProblem,
  SaveRevisionOutcome,
} from "../model/pages";

export type {
  Block,
  BlockType,
  CreatePageOutcome,
  DeletePageOutcome,
  Field,
  FieldIssue,
  FieldValue,
  NewPage,
  Page,
  PageStatus,
  PageSummary,
  PublicationOutcome,
  RevisionDraft,
  RevisionProblem,
  SaveRevisionOutcome,
  TitleIssue,
};
export { fieldIssue, isSlug, newBlock, pageStatus, slugOf, titleIssue };

/**
 * The Website feature for the rest of the frontend: the public pages and
 * their drafts (ADR 022). A plain object; app/composition creates it and
 * passes it to the feature's screens through WebsiteFacadeProvider. All of
 * it needs website.edit; publishing and unpublishing need website.publish. A
 * read runs until its signal cancels it.
 */
export type WebsiteFacade = {
  pages(signal: AbortSignal): Promise<RequestResult<readonly PageSummary[]>>;
  /**
   * The latest revision of a page, with a value for every field, or null
   * when no page has the ID.
   */
  page(id: string, signal: AbortSignal): Promise<RequestResult<Page | null>>;
  /** Creates an unpublished page without blocks. */
  create(page: NewPage): Promise<CreatePageOutcome>;
  /** Saves the content as the next revision, which visitors do not see yet. */
  save(draft: RevisionDraft): Promise<SaveRevisionOutcome>;
  publish(pageId: string, revision: number): Promise<PublicationOutcome>;
  unpublish(pageId: string): Promise<PublicationOutcome>;
  /** Deletes a page with all revisions; it must not be published. */
  delete(pageId: string): Promise<DeletePageOutcome>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createWebsiteFacade(rpc: RpcClient): WebsiteFacade {
  const assembly = createWebsiteAssembly(rpc);
  return {
    pages: (signal) => assembly.gateway().pages(signal),
    async page(id, signal) {
      const result = await assembly.gateway().page(id, signal);
      return result.kind === "success" && result.data !== null
        ? { kind: "success", data: withAllValues(result.data) }
        : result;
    },
    create: (page) =>
      assembly.gateway().create({ ...page, title: page.title.trim() }),
    save: (draft) =>
      assembly.gateway().save({ ...draft, title: draft.title.trim() }),
    publish: (pageId, revision) => assembly.gateway().publish(pageId, revision),
    unpublish: (pageId) => assembly.gateway().unpublish(pageId),
    delete: (pageId) => assembly.gateway().delete(pageId),
  };
}
