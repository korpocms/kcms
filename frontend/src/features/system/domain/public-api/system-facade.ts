import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import { createSystemAssembly } from "../internal/assembly/system-assembly";
import {
  MAX_MAIL_HEADERS,
  type MailHeaderIssue,
  mailHeaderIssues,
} from "../internal/mail-header-rules";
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
export { MAX_MAIL_HEADERS, mailHeaderIssues };

/**
 * The System feature for the rest of the frontend: the mail settings of
 * the installation and the test mail (ADR 031). A plain object;
 * app/composition creates it and passes it to the feature's sections
 * through SystemFacadeProvider. Every method needs system.mail.manage.
 */
export type SystemFacade = {
  mailSettings(): Promise<MailSettings>;
  /** Saves the settings; the headers replace the stored ones. */
  saveMailSettings(draft: MailSettingsDraft): Promise<MailSaveOutcome>;
  /** Sends a test mail with the stored settings to the caller's address. */
  sendTestMail(): Promise<TestMailOutcome>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createSystemFacade(rpc: RpcClient): SystemFacade {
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
  };
}
