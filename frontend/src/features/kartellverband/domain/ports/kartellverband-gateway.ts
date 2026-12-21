import type { KvProfileOutcome, KvSaveOutcome } from "../model/kv-profile";

/**
 * The Kartellverband operations of the API, which the data access layer
 * implements.
 */
export type KartellverbandGateway = {
  profile(memberId: string): Promise<KvProfileOutcome>;
  saveProfile(
    memberId: string,
    kvNumber: string | null,
  ): Promise<KvSaveOutcome>;
};
