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
  mailSettings(): Promise<MailSettings>;
  saveMailSettings(draft: MailSettingsDraft): Promise<MailSaveOutcome>;
  sendTestMail(): Promise<TestMailOutcome>;
  health(from: Date, to: Date): Promise<HealthReport>;
  saveWorkerLimit(workerLimit: number | null): Promise<WorkerLimitSaveOutcome>;
};
