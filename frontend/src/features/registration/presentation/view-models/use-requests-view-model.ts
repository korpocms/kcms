import { usePageFilters } from "../../../../core/search-query/public-api/page-filters";
import { defineRead, latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import { useState } from "react";
import type {
  RegistrationCreationResult,
  RegistrationDecisionResult,
  RegistrationFacade,
  RegistrationInvitation,
  RegistrationRequest,
} from "../../domain/public-api/registration-facade";
import type {
  InvitationDialog,
  InvitationMailState,
  RequestDecision,
  RequestEntry,
  RequestsFilter,
  RequestsShown,
  RequestsState,
  RequestsToast,
} from "../views/requests-view";
import { archivedRequestsRead, requestsRead } from "./requests-query";

type Decision = {
  readonly kind: "created" | "archived" | "restored";
  readonly run: () => Promise<
    RegistrationCreationResult | RegistrationDecisionResult
  >;
};

const memberChoicesRead = (facade: RegistrationFacade) =>
  defineRead({
    key: ["registration", "member-choices"],
    run: (signal) => facade.memberChoices(signal),
  });

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The state and actions of the request administration: the open or the
 * archived requests, creating or archiving the chosen open one, and
 * restoring the chosen archived one.
 */
export function useRequestsViewModel(facade: RegistrationFacade) {
  const cache = useReadCache();
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<RequestsState["notice"]>("none");
  const [review, setReview] = useState<RequestsState["review"]>("closed");
  const [decision, setDecision] = useState<RequestDecision>("create");
  // null until someone is chosen; the first member is then preselected.
  const [memberChoice, setMemberChoice] = useState<string | null>(null);
  // null until a status is chosen; the first one is then preselected.
  const [statusChoice, setStatusChoice] = useState<string | null>(null);
  const [since, setSince] = useState("");
  const [sinceChecked, setSinceChecked] = useState(false);
  const shownFilter = usePageFilters([
    { kind: "single", id: "shown", options: ["open", "archived"] },
  ]);
  const shown: RequestsShown =
    shownFilter.selected("shown")[0] === "archived" ? "archived" : "open";
  // Each list keeps its own order, its default first.
  const orderId = `order-${shown}`;
  const orderFilter = usePageFilters([
    {
      kind: "single",
      id: orderId,
      showsOnly: true,
      options: shown === "open" ? ["oldest", "newest"] : ["newest", "oldest"],
    },
  ]);
  const filter: RequestsFilter = {
    shown,
    order: orderFilter.selected(orderId)[0] === "newest" ? "newest" : "oldest",
  };
  const [confirmArchive, setConfirmArchive] =
    useState<RequestsState["confirmArchive"]>("closed");
  const [toast, setToast] = useState<RequestsToast>({ kind: "none" });
  const [invitation, setInvitation] = useState<InvitationDialog>({
    kind: "closed",
  });
  const openRequests = useRead(requestsRead(facade));
  const archivedRequests = useRead(
    shown === "archived" ? archivedRequestsRead(facade) : null,
  );
  const requests = shown === "archived" ? archivedRequests : openRequests;
  // Without members.view the page still works and offers a new member only.
  const memberChoices = useRead(memberChoicesRead(facade));
  const decide = useChange({
    // Shows the outcome itself and resolves without it: the cache keeps
    // the outcome of a change, and the link of an invitation must not
    // outlive its dialog.
    run: async (decision: Decision) => {
      const result = await decision.run();
      setNotice(noticeOf(result));
      switch (result.kind) {
        case "created":
          showInvitation(result.invitation);
          break;
        case "done":
          if (decision.kind !== "created") {
            setToast({
              kind: "done",
              key: crypto.randomUUID(),
              decision: decision.kind,
            });
          }
          break;
      }
      return { kind: "shown" };
    },
    onSettled: () => {
      setConfirmArchive("closed");
      setDecision("create");
      setMemberChoice(null);
      resetStatus();
      void cache.invalidate(requestsRead(facade).key);
      void cache.invalidate(archivedRequestsRead(facade).key);
      void cache.invalidate(memberChoicesRead(facade).key);
    },
  });
  const showInvitation = (invitation: RegistrationInvitation): void => {
    switch (invitation.kind) {
      case "sent":
        setToast({
          kind: "created",
          key: crypto.randomUUID(),
          expiresAt: invitation.expiresAt,
        });
        return;
      case "not-sent":
        setInvitation({
          kind: "not-sent",
          reason: invitation.reason,
          link:
            invitation.link === null
              ? { kind: "withheld" }
              : { kind: "shown", ...invitation.link },
        });
    }
  };
  const selected = latestData(requests)?.find(
    (request) => request.id === selectedId,
  );
  const loadedChoices = latestData(memberChoices);
  const choices = loadedChoices === "not-permitted" ? undefined : loadedChoices;
  const list = ((): RequestsState["list"] => {
    switch (requests.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        return {
          kind: "loaded",
          requests: sorted(requests.data.map(entry), filter.order),
        };
    }
  })();
  const members = choices?.members ?? [];
  // Until the choices are loaded, nothing is known to be missing.
  const invitationMail: InvitationMailState = choices?.invitationMail ?? {
    kind: "available",
  };
  const memberId = memberChoice ?? members[0]?.id ?? "";
  const statuses = choices?.statuses ?? [];
  const statusId = statusChoice ?? statuses[0]?.id ?? "";
  const sinceInvalid = !DATE.test(since);

  const state: RequestsState = {
    filter,
    filterSections: [
      // Another list leaves the chosen request behind.
      ...shownFilter.sections.map((section) =>
        section.kind === "single"
          ? {
              ...section,
              options: section.options.map((option) => ({
                ...option,
                onSelect: () => {
                  option.onSelect();
                  setSelectedId(undefined);
                  setNotice("none");
                },
              })),
            }
          : section,
      ),
      ...orderFilter.sections,
    ],
    list,
    selected:
      selected === undefined
        ? { kind: "none" }
        : { kind: "request", request: entry(selected) },
    review,
    decision,
    memberChoice: memberId,
    members,
    statusChoice: statusId,
    statuses,
    since,
    sinceProblem: sinceChecked && sinceInvalid ? "invalid" : "none",
    invitationMail,
    invitation,
    notice,
    confirmArchive,
    toast,
    busy: decide.isRunning ? "pending" : "enabled",
  };

  const run = (
    kind: Decision["kind"],
    action: (id: string) => ReturnType<Decision["run"]>,
  ) => {
    if (selected !== undefined && !decide.isRunning) {
      decide.start({ kind, run: () => action(selected.id) });
    }
  };
  const create = (memberId: string | null) =>
    run("created", (id) =>
      facade.create(
        id,
        memberId,
        memberId === null ? { statusId, since } : undefined,
      ),
    );
  function resetStatus() {
    setStatusChoice(null);
    setSince("");
    setSinceChecked(false);
  }

  return {
    state,
    onDetailClose: () => {
      setSelectedId(undefined);
      setNotice("none");
    },
    onSelect: (id: string) => {
      setSelectedId(id);
      setConfirmArchive("closed");
      setReview("closed");
      setDecision("create");
      setMemberChoice(null);
      resetStatus();
      setNotice("none");
    },
    onFilterReset: () => {
      shownFilter.reset();
      orderFilter.reset();
    },
    onReviewOpenChange: (isOpen: boolean) =>
      setReview(isOpen ? "open" : "closed"),
    onDecisionChange: (value: string) =>
      setDecision(value === "link" || value === "archive" ? value : "create"),
    onMemberChange: setMemberChoice,
    onStatusChange: setStatusChoice,
    onSinceChange: setSince,
    onDecide: () => {
      switch (decision) {
        case "create":
          setSinceChecked(true);
          if (sinceInvalid || statusId === "") {
            return;
          }
          setReview("closed");
          return create(null);
        case "link":
          setReview("closed");
          return create(memberId);
        case "archive":
          setReview("closed");
          return setConfirmArchive("open");
      }
    },
    onArchiveConfirm: () => run("archived", (id) => facade.archive(id)),
    onArchiveCancel: () => setConfirmArchive("closed"),
    onRestore: () => run("restored", (id) => facade.restore(id)),
    onInvitationClose: () => setInvitation({ kind: "closed" }),
  };
}

function noticeOf(
  result: RegistrationCreationResult | RegistrationDecisionResult,
): RequestsState["notice"] {
  switch (result.kind) {
    case "created":
    case "done":
      return "none";
    case "email-taken":
    case "member-has-account":
    case "not-permitted":
    case "refused":
      return result.kind;
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
    case "cancelled":
      return "failed";
  }
}

function entry(request: RegistrationRequest): RequestEntry {
  const [year, month, day] = request.birthday.split("-").map(Number);
  return {
    id: request.id,
    name: `${request.firstName} ${request.lastName}`,
    email: request.email,
    // A calendar day, so it is built in local time and never shifts by a
    // time zone.
    birthday: new Date(year ?? 0, (month ?? 1) - 1, day ?? 1),
    submittedAt: new Date(request.submittedAt),
    status:
      request.archivedAt === null
        ? { kind: "open" }
        : { kind: "archived", archivedAt: new Date(request.archivedAt) },
  };
}

function sorted(
  requests: readonly RequestEntry[],
  order: RequestsFilter["order"],
): readonly RequestEntry[] {
  const sign = order === "oldest" ? 1 : -1;
  return [...requests].sort(
    (a, b) => sign * (shownDate(a).getTime() - shownDate(b).getTime()),
  );
}

/** The date a row of the list shows. */
function shownDate(request: RequestEntry): Date {
  return request.status.kind === "archived"
    ? request.status.archivedAt
    : request.submittedAt;
}
