import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type { KvProfileOutcome, KvSaveOutcome } from "../model/kv-profile";

/**
 * The Kartellverband operations of the API, which the data access layer
 * implements.
 */
export type KartellverbandGateway = {
  profile(
    memberId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<KvProfileOutcome>>;
  saveProfile(
    memberId: string,
    kvNumber: string | null,
  ): Promise<KvSaveOutcome>;
};
