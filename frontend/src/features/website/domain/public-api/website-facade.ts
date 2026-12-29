import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createWebsiteAssembly } from "../internal/assembly/website-assembly";
import {
  type FieldIssue,
  fieldIssue,
  isSlug,
  MAX_SEO_LENGTHS,
  newBlock,
  type PageStatus,
  pageStatus,
  seoIssue,
  slugOf,
  type TitleIssue,
  titleIssue,
  withAllValues,
} from "../internal/page-rules";
import { navigationProblems, trimmedEntry } from "../internal/site-rules";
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
  Seo,
  SeoTextField,
} from "../model/pages";
import type {
  ChangeSlugOutcome,
  NavigationEntry,
  NavigationProblem,
  NavigationTarget,
  SaveNavigationOutcome,
  SaveSettingsOutcome,
  SiteSettings,
} from "../model/site";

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
  ChangeSlugOutcome,
  NavigationEntry,
  NavigationProblem,
  NavigationTarget,
  SaveNavigationOutcome,
  SaveSettingsOutcome,
  Seo,
  SeoTextField,
  SiteSettings,
  TitleIssue,
};
export {
  fieldIssue,
  isSlug,
  MAX_SEO_LENGTHS,
  navigationProblems,
  newBlock,
  pageStatus,
  seoIssue,
  slugOf,
  titleIssue,
};

/**
 * The Website feature for the rest of the frontend: the public pages and
 * their drafts, the navigation, and the settings of the site (ADR 022). A plain object; app/composition creates it and
 * passes it to the feature's screens through WebsiteFacadeProvider. All of
 * it needs website.edit; publishing, unpublishing, the address of a
 * published page, the navigation, and the settings need website.publish. A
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
  /** Moves a page to another address; the old one leads nowhere. */
  changeSlug(pageId: string, slug: string): Promise<ChangeSlugOutcome>;
  navigation(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly NavigationEntry[]>>;
  /** Replaces the navigation, which visitors see at once. */
  saveNavigation(
    entries: readonly NavigationEntry[],
  ): Promise<SaveNavigationOutcome>;
  settings(signal: AbortSignal): Promise<RequestResult<SiteSettings>>;
  saveSettings(settings: SiteSettings): Promise<SaveSettingsOutcome>;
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
    changeSlug: (pageId, slug) =>
      assembly.siteGateway().changeSlug(pageId, slug),
    navigation: (signal) => assembly.siteGateway().navigation(signal),
    saveNavigation: (entries) =>
      assembly.siteGateway().saveNavigation(entries.map(trimmedEntry)),
    settings: (signal) => assembly.siteGateway().settings(signal),
    saveSettings: (settings) => assembly.siteGateway().saveSettings(settings),
  };
}
