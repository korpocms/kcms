import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  CreatePageOutcome,
  DeletePageOutcome,
  NewPage,
  Page,
  PageSummary,
  PublicationOutcome,
  RevisionDraft,
  SaveRevisionOutcome,
} from "../model/pages";

/**
 * The Website operations of the API, which the data access layer
 * implements.
 */
export type WebsiteGateway = {
  pages(signal: AbortSignal): Promise<RequestResult<readonly PageSummary[]>>;
  /** The page as stored, or null when no page has the ID. */
  page(id: string, signal: AbortSignal): Promise<RequestResult<Page | null>>;
  create(page: NewPage): Promise<CreatePageOutcome>;
  save(draft: RevisionDraft): Promise<SaveRevisionOutcome>;
  publish(pageId: string, revision: number): Promise<PublicationOutcome>;
  unpublish(pageId: string): Promise<PublicationOutcome>;
  delete(pageId: string): Promise<DeletePageOutcome>;
};
