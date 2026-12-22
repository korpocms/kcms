import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  MAX_MAIL_HEADERS,
  type MailEncryption,
  type MailHeader,
  type MailSaveOutcome,
  type MailSettings,
  type MailSettingsProblem,
  mailHeaderIssues,
  type SystemFacade,
  type TestMailOutcome,
} from "../../domain/public-api/system-facade";
import type {
  FieldError,
  HeaderRow,
  MailForm,
  MailSettingsState,
  MailTextField,
} from "../views/mail-settings-view";

const QUERY_KEY = ["system", "mail"] as const;

const HOST = /^[A-Za-z0-9.:[\]-]+$/;
const EMAIL = /^[^\s@]+@[^\s@]+$/;

/**
 * The values being edited, until they are saved or the page is left.
 */
type Draft = {
  readonly host: string;
  readonly port: string;
  readonly encryption: MailEncryption;
  readonly username: string;
  /** The new password, or null to remove the stored one. */
  readonly password: string | null;
  readonly senderAddress: string;
  readonly batchSize: string;
  readonly headers: readonly DraftHeader[];
};

/** A header being edited, with the key of its row. */
type DraftHeader = MailHeader & { readonly key: number };

type Refused = {
  readonly fields: ReadonlySet<string>;
  readonly headers: ReadonlyMap<number, "name" | "value">;
  readonly tooMany: boolean;
};

const NOTHING_REFUSED: Refused = {
  fields: new Set(),
  headers: new Map(),
  tooMany: false,
};

/**
 * The state and actions of the mail settings: the form, saving with the
 * checks of the backend done first, and the test mail with its result.
 * The password is never loaded; an empty field keeps the stored one.
 */
export function useMailSettingsViewModel(facade: SystemFacade) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [checked, setChecked] = useState(false);
  const [refused, setRefused] = useState<Refused>(NOTHING_REFUSED);
  const [notice, setNotice] = useState<MailForm["notice"]>("none");
  const [testResult, setTestResult] = useState<MailForm["testResult"]>({
    kind: "none",
  });
  const [toast, setToast] = useState<MailSettingsState["toast"]>({
    kind: "none",
  });
  const settings = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => facade.mailSettings(),
  });

  const save = useMutation({
    mutationFn: (values: Draft): Promise<MailSaveOutcome> =>
      facade.saveMailSettings({
        host: values.host,
        port: Number(values.port),
        encryption: values.encryption,
        username: values.username,
        password:
          values.password === null
            ? { kind: "remove" }
            : values.password === ""
              ? { kind: "keep" }
              : { kind: "set", password: values.password },
        senderAddress: values.senderAddress,
        batchSize: Number(values.batchSize),
        headers: values.headers.map(({ name, value }) => ({ name, value })),
      }),
    onSuccess: (outcome) => {
      switch (outcome.kind) {
        case "saved":
          queryClient.setQueryData(QUERY_KEY, outcome.settings);
          setDraft(null);
          setChecked(false);
          setRefused(NOTHING_REFUSED);
          setNotice("none");
          setTestResult({ kind: "none" });
          setToast((last) => ({
            kind: "saved",
            key: last.kind === "saved" ? last.key + 1 : 1,
          }));
          return;
        case "rejected":
          setRefused(refusedOf(outcome.problems));
          setNotice("rejected");
      }
    },
    onError: () => setNotice("save-failed"),
  });

  const sendTest = useMutation({
    mutationFn: (): Promise<TestMailOutcome> => facade.sendTestMail(),
    onSuccess: (outcome) => setTestResult(outcome),
    onError: () => setTestResult({ kind: "error" }),
  });

  const loaded = settings.data;
  const values = draft ?? (loaded === undefined ? null : draftOf(loaded));

  const content = ((): MailSettingsState["content"] => {
    if (settings.isPending) {
      return { kind: "loading" };
    }
    if (settings.isError || loaded === undefined || values === null) {
      return { kind: "failed" };
    }
    return {
      kind: "loaded",
      form: formOf(loaded, values, {
        dirty: draft !== null,
        checked,
        refused,
        notice,
        testResult,
        saving: save.isPending,
        testing: sendTest.isPending,
      }),
    };
  })();

  const edit = (change: (current: Draft) => Draft) => {
    if (values !== null) {
      setDraft(change(values));
      setNotice("none");
      setRefused(NOTHING_REFUSED);
    }
  };

  return {
    state: { content, toast } satisfies MailSettingsState,
    onChange: (field: MailTextField, value: string) =>
      edit((current) => ({ ...current, [field]: value })),
    onEncryptionChange: (encryption: MailEncryption) =>
      edit((current) => ({ ...current, encryption })),
    onPasswordChange: (password: string) =>
      edit((current) => ({ ...current, password })),
    onRemovePassword: () => edit((current) => ({ ...current, password: null })),
    onKeepPassword: () => edit((current) => ({ ...current, password: "" })),
    onHeaderChange: (index: number, part: "name" | "value", value: string) =>
      edit((current) => ({
        ...current,
        headers: current.headers.map((header, at) =>
          at === index ? { ...header, [part]: value } : header,
        ),
      })),
    onAddHeader: () =>
      edit((current) => ({
        ...current,
        headers: [
          ...current.headers,
          {
            key: Math.max(-1, ...current.headers.map((h) => h.key)) + 1,
            name: "",
            value: "",
          },
        ],
      })),
    onRemoveHeader: (index: number) =>
      edit((current) => ({
        ...current,
        headers: current.headers.filter((_, at) => at !== index),
      })),
    onSave: () => {
      if (values === null || save.isPending) {
        return;
      }
      setChecked(true);
      if (hasErrors(values)) {
        setNotice("rejected");
        return;
      }
      save.mutate(values);
    },
    onSendTest: () => {
      if (!sendTest.isPending) {
        setTestResult({ kind: "none" });
        sendTest.mutate();
      }
    },
  };
}

function draftOf(settings: MailSettings): Draft {
  return {
    host: settings.host,
    port: String(settings.port),
    encryption: settings.encryption,
    username: settings.username,
    password: "",
    senderAddress: settings.senderAddress,
    batchSize: String(settings.batchSize),
    headers: settings.headers.map((header, key) => ({ ...header, key })),
  };
}

function formOf(
  settings: MailSettings,
  values: Draft,
  status: {
    readonly dirty: boolean;
    readonly checked: boolean;
    readonly refused: Refused;
    readonly notice: MailForm["notice"];
    readonly testResult: MailForm["testResult"];
    readonly saving: boolean;
    readonly testing: boolean;
  },
): MailForm {
  const local = status.checked ? localErrors(values) : NO_ERRORS;
  const refused = status.refused;
  const error = (field: keyof LocalErrors): FieldError =>
    local[field] || refused.fields.has(field) ? "invalid" : "none";
  const issues = status.checked
    ? mailHeaderIssues(values.headers)
    : new Map<number, HeaderRow["issue"]>();
  return {
    server: settings.configured ? "configured" : "unconfigured",
    host: values.host,
    port: values.port,
    encryption: values.encryption,
    username: values.username,
    password:
      values.password === null
        ? { kind: "removing" }
        : settings.passwordSet
          ? { kind: "stored", value: values.password }
          : { kind: "none-stored", value: values.password },
    senderAddress: values.senderAddress,
    batchSize: values.batchSize,
    headers: values.headers.map(
      (header, index): HeaderRow => ({
        key: String(header.key),
        name: header.name,
        value: header.value,
        issue: issues.get(index) ?? refused.headers.get(index) ?? "none",
      }),
    ),
    errors: {
      host: error("host"),
      port: error("port"),
      username: refused.fields.has("username") ? "invalid" : "none",
      password: refused.fields.has("password") ? "invalid" : "none",
      senderAddress: error("senderAddress"),
      batchSize: error("batchSize"),
      headers: refused.tooMany ? "too-many" : "none",
    },
    addHeader:
      values.headers.length >= MAX_MAIL_HEADERS ? "disabled" : "enabled",
    notice: status.notice,
    saveState: status.saving ? "pending" : "enabled",
    test: !settings.configured
      ? { kind: "needs-server" }
      : status.dirty
        ? { kind: "needs-save" }
        : { kind: "ready", button: status.testing ? "pending" : "enabled" },
    testResult: status.testResult,
  };
}

type LocalErrors = {
  readonly host: boolean;
  readonly port: boolean;
  readonly senderAddress: boolean;
  readonly batchSize: boolean;
};

const NO_ERRORS: LocalErrors = {
  host: false,
  port: false,
  senderAddress: false,
  batchSize: false,
};

const MAX_BATCH_SIZE = 500;

function localErrors(values: Draft): LocalErrors {
  return {
    host: !HOST.test(values.host.trim()),
    port: !isWholeNumberIn(values.port, 1, 65535),
    senderAddress: !EMAIL.test(values.senderAddress.trim()),
    batchSize: !isWholeNumberIn(values.batchSize, 1, MAX_BATCH_SIZE),
  };
}

function isWholeNumberIn(value: string, min: number, max: number): boolean {
  const number = Number(value);
  return /^\d+$/.test(value.trim()) && number >= min && number <= max;
}

function hasErrors(values: Draft): boolean {
  return (
    Object.values(localErrors(values)).includes(true) ||
    mailHeaderIssues(values.headers).size > 0
  );
}

function refusedOf(problems: readonly MailSettingsProblem[]): Refused {
  const fields = new Set<string>();
  const headers = new Map<number, "name" | "value">();
  let tooMany = false;
  for (const problem of problems) {
    switch (problem.kind) {
      case "field":
        fields.add(problem.field);
        break;
      case "header":
        headers.set(problem.index, problem.part);
        break;
      case "headers":
        tooMany = true;
        break;
      case "settings":
        break;
    }
  }
  return { fields, headers, tooMany };
}
