import { RequestPriority } from "../../../core/network/public-api/request-options";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  HealthReport,
  WorkerLimitSaveOutcome,
} from "../domain/model/health";
import type {
  MailSaveOutcome,
  MailSettingsProblem,
  PasswordChange,
  TestMailOutcome,
} from "../domain/model/mail-settings";
import type { SystemGateway } from "../domain/ports/system-gateway";
import type { components, operations } from "./system-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const BAD_REQUEST = 400;
const MAIL_UNAVAILABLE = 2;
const MAIL_FAILED = 3;

const HEADER_POINTER = /^\/headers\/(\d+)\/(name|value)$/;
const FIELDS = [
  "host",
  "port",
  "username",
  "password",
  "senderAddress",
  "batchSize",
] as const;

/** Sent once, and the answer waits for the mail server. */
const ONE_MAIL = { retries: 0, timeoutSeconds: 30 };

/**
 * Never repeated, as the caller ticks again anyway. The answer comes after
 * a run, which may start its last step at the end of its 20 seconds. The
 * requests of the page go first.
 */
const TICK = {
  retries: 0,
  timeoutSeconds: 45,
  priority: RequestPriority.Background,
  returnsUpdatePause: true,
};

/**
 * The SystemGateway on the System operations of the API (ADR 031). A
 * refused value of the settings becomes a problem at its field; every
 * other failure is passed on.
 */
export function createSystemApiGateway(rpc: RpcClient): SystemGateway {
  return {
    mailSettings(signal) {
      const body: Body<"v1/system.mail.get"> = {};
      return rpc.call<Schemas["MailSettings"]>("v1/system.mail.get", body, {
        signal,
      });
    },
    async saveMailSettings(draft): Promise<MailSaveOutcome> {
      const body: Body<"v1/system.mail.save"> = {
        host: draft.host,
        port: draft.port,
        encryption: draft.encryption,
        username: draft.username,
        senderAddress: draft.senderAddress,
        headers: draft.headers,
        batchSize: draft.batchSize,
        ...password(draft.password),
      };
      const result = await rpc.call<Schemas["MailSettings"]>(
        "v1/system.mail.save",
        body,
      );
      if (result.kind === "success") {
        return { kind: "saved", settings: result.data };
      }
      if (result.kind === "serverError" && result.status === BAD_REQUEST) {
        return {
          kind: "rejected",
          problems: result.errors.map((field) => problemAt(field.pointer)),
        };
      }
      return result;
    },
    async sendTestMail(): Promise<TestMailOutcome> {
      const body: Body<"v1/system.mail.test"> = {};
      const result = await rpc.call<Schemas["TestMailSent"]>(
        "v1/system.mail.test",
        body,
        ONE_MAIL,
      );
      if (result.kind === "success") {
        return { kind: "sent", recipient: result.data.recipient };
      }
      if (result.kind === "serverError" && result.code === MAIL_UNAVAILABLE) {
        return { kind: "unavailable" };
      }
      if (result.kind === "serverError" && result.code === MAIL_FAILED) {
        return { kind: "failed", reason: result.detail };
      }
      return result;
    },
    async health(from, to, signal) {
      const body: Body<"v1/system.health.get"> = {
        from: from.toISOString(),
        to: to.toISOString(),
      };
      const result = await rpc.call<Schemas["HealthReport"]>(
        "v1/system.health.get",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: reportOf(result.data) }
        : result;
    },
    tick() {
      const body: Body<"v1/system.tick"> = {};
      return rpc.call("v1/system.tick", body, TICK);
    },
    async saveWorkerLimit(workerLimit): Promise<WorkerLimitSaveOutcome> {
      const body: Body<"v1/system.health.workerLimit.save"> = { workerLimit };
      const result = await rpc.call<Schemas["WorkerLimitSetting"]>(
        "v1/system.health.workerLimit.save",
        body,
      );
      if (result.kind === "success") {
        return { kind: "saved", workerLimit: result.data.workerLimit };
      }
      if (result.kind === "serverError" && result.status === BAD_REQUEST) {
        return { kind: "rejected" };
      }
      return result;
    },
  };
}

/** The health figures with their times as dates. */
function reportOf(report: Schemas["HealthReport"]): HealthReport {
  return {
    totals: report.totals.map((total) => ({
      hour: new Date(total.hour),
      requests: total.requests,
      status: total.status,
      buckets: total.buckets,
      durationSumMs: total.durationSumMs,
      parallelPeak: total.parallelPeak,
    })),
    operations: report.operations.map((operation) => ({
      ...operation,
      hours: operation.hours.map((hour) => ({
        hour: new Date(hour.hour),
        requests: hour.requests,
        p95Ms: hour.p95Ms,
      })),
    })),
    checks: report.checks.map((check) => ({
      check: check.check,
      operation: check.operation,
      runs: check.runs.map((run) => ({
        from: new Date(run.from),
        to: new Date(run.to),
        state: run.state,
      })),
    })),
    workerLimit: report.workerLimit,
    slowest: report.slowest.map((request) => ({
      ...request,
      time: new Date(request.time),
    })),
  };
}

function password(change: PasswordChange): { password?: string } {
  switch (change.kind) {
    case "keep":
      return {};
    case "set":
      return { password: change.password };
    case "remove":
      return { password: "" };
  }
}

/**
 * The refused value a JSON pointer of the request names, such as
 * /headers/2/name.
 */
function problemAt(pointer: string): MailSettingsProblem {
  const header = HEADER_POINTER.exec(pointer);
  if (header !== null) {
    return {
      kind: "header",
      index: Number(header[1]),
      part: header[2] === "value" ? "value" : "name",
    };
  }
  if (pointer === "/headers" || pointer.startsWith("/headers/")) {
    return { kind: "headers" };
  }
  const field = FIELDS.find((name) => pointer === `/${name}`);
  return field === undefined ? { kind: "settings" } : { kind: "field", field };
}
