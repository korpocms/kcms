import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type { HealthReport, WorkerLimitSaveOutcome } from "../model/health";
import type {
  MailSaveOutcome,
  MailSettings,
  MailSettingsDraft,
  TestMailOutcome,
} from "../model/mail-settings";

/**
 * The System operations of the API, which the data access layer
 * implements.
 */
export type SystemGateway = {
  mailSettings(signal: AbortSignal): Promise<RequestResult<MailSettings>>;
  saveMailSettings(draft: MailSettingsDraft): Promise<MailSaveOutcome>;
  sendTestMail(): Promise<TestMailOutcome>;
  health(
    from: Date,
    to: Date,
    signal: AbortSignal,
  ): Promise<RequestResult<HealthReport>>;
  tick(): Promise<RequestResult<unknown>>;
  saveWorkerLimit(workerLimit: number | null): Promise<WorkerLimitSaveOutcome>;
};
