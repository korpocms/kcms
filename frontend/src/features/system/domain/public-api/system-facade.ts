import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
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
 * system.health.manage. It also triggers background work. A plain object; app/composition creates it and
 * passes it to the feature's screens through SystemFacadeProvider.
 */
export type SystemFacade = {
  /** The stored settings, until signal cancels it. */
  mailSettings(signal: AbortSignal): Promise<RequestResult<MailSettings>>;
  /** Saves the settings; the headers replace the stored ones. */
  saveMailSettings(draft: MailSettingsDraft): Promise<MailSaveOutcome>;
  /** Sends a test mail with the stored settings to the caller's address. */
  sendTestMail(): Promise<TestMailOutcome>;
  /**
   * The health figures from the hour from up to the hour to, both whole
   * UTC hours at most 90 days apart, until signal cancels it.
   */
  health(
    from: Date,
    to: Date,
    signal: AbortSignal,
  ): Promise<RequestResult<HealthReport>>;
  /**
   * Runs the background work that is due, such as the next steps of an
   * update, and resolves once it has run (ADR 033). Needs no permission.
   */
  tick(): Promise<RequestResult<unknown>>;
  /** Sets the worker limit, or removes it with null. */
  saveWorkerLimit(workerLimit: number | null): Promise<WorkerLimitSaveOutcome>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createSystemFacade(rpc: RpcClient): SystemFacade {
  const assembly = createSystemAssembly(rpc);
  return {
    mailSettings: (signal) => assembly.gateway().mailSettings(signal),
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
    health: (from, to, signal) => assembly.gateway().health(from, to, signal),
    tick: () => assembly.gateway().tick(),
    saveWorkerLimit: (workerLimit) =>
      assembly.gateway().saveWorkerLimit(workerLimit),
  };
}
