import type { LegacyRpcClient } from "../../../../core/network/public-api/legacy-clients";
import { createSystemAssembly } from "../internal/assembly/system-assembly";
import {
  MAX_MAIL_HEADERS,
  type MailHeaderIssue,
  mailHeaderIssues,
} from "../internal/mail-header-rules";
import {
  HEALTH_BUCKET_BOUNDS_MS,
  type HealthCheck,
  type HealthCheckRun,
  type HealthHour,
  type HealthOperation,
  type HealthOperationHour,
  type HealthReport,
  type HealthSlowRequest,
  type HealthStatusCounts,
  WORKER_LIMIT_MAX,
  WORKER_LIMIT_MIN,
  type WorkerLimitSaveOutcome,
} from "../model/health";
import type {
  MailEncryption,
  MailHeader,
  MailSaveOutcome,
  MailSettings,
  MailSettingsDraft,
  MailSettingsProblem,
  PasswordChange,
  TestMailOutcome,
} from "../model/mail-settings";

export type {
  HealthCheck,
  HealthCheckRun,
  HealthHour,
  HealthOperation,
  HealthOperationHour,
  HealthReport,
  HealthSlowRequest,
  HealthStatusCounts,
  WorkerLimitSaveOutcome,
  MailEncryption,
  MailHeader,
  MailHeaderIssue,
  MailSaveOutcome,
  MailSettings,
  MailSettingsDraft,
  MailSettingsProblem,
  PasswordChange,
  TestMailOutcome,
};
export {
  HEALTH_BUCKET_BOUNDS_MS,
  MAX_MAIL_HEADERS,
  mailHeaderIssues,
  WORKER_LIMIT_MAX,
  WORKER_LIMIT_MIN,
};

/**
 * The System feature for the rest of the frontend: the mail settings of
 * the installation and the test mail (ADR 031), which need
 * system.mail.manage, and the health figures (ADR 045), which need
 * system.health.read, with the worker limit, which needs
 * system.health.manage. A plain object; app/composition creates it and
 * passes it to the feature's screens through SystemFacadeProvider.
 */
export type SystemFacade = {
  mailSettings(): Promise<MailSettings>;
  /** Saves the settings; the headers replace the stored ones. */
  saveMailSettings(draft: MailSettingsDraft): Promise<MailSaveOutcome>;
  /** Sends a test mail with the stored settings to the caller's address. */
  sendTestMail(): Promise<TestMailOutcome>;
  /**
   * The health figures from the hour from up to the hour to, both whole
   * UTC hours at most 90 days apart.
   */
  health(from: Date, to: Date): Promise<HealthReport>;
  /** Sets the worker limit, or removes it with null. */
  saveWorkerLimit(workerLimit: number | null): Promise<WorkerLimitSaveOutcome>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createSystemFacade(rpc: LegacyRpcClient): SystemFacade {
  const assembly = createSystemAssembly(rpc);
  return {
    mailSettings: () => assembly.gateway().mailSettings(),
    saveMailSettings: (draft) =>
      assembly.gateway().saveMailSettings({
        ...draft,
        host: draft.host.trim(),
        username: draft.username.trim(),
        senderAddress: draft.senderAddress.trim(),
        headers: draft.headers.map((header) => ({
          name: header.name.trim(),
          value: header.value.trim(),
        })),
      }),
    sendTestMail: () => assembly.gateway().sendTestMail(),
    health: (from, to) => assembly.gateway().health(from, to),
    saveWorkerLimit: (workerLimit) =>
      assembly.gateway().saveWorkerLimit(workerLimit),
  };
}
