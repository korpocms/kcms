import { usePageFilters } from "../../../../core/search-query/public-api/page-filters";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import {
  ARCHIVED_REQUESTS_QUERY_KEY,
  REQUESTS_QUERY_KEY,
} from "./requests-query";

/**
 * A decision that ended: done, with the invitation of a created account,
 * or refused.
 */
type Settled =
  | {
      readonly kind: "done";
      readonly invitation: RegistrationInvitation | null;
    }
  | {
      readonly kind: "refused";
      readonly result: Exclude<RegistrationDecisionResult, "done">;
    };

type Decision = {
  readonly kind: "created" | "archived" | "restored";
  readonly run: () => Promise<Settled>;
};

const MEMBER_CHOICES_QUERY_KEY = ["registration", "member-choices"] as const;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The state and actions of the request administration: the open or the
 * archived requests, creating or archiving the chosen open one, and
 * restoring the chosen archived one.
 */
export function useRequestsViewModel(facade: RegistrationFacade) {
  const queryClient = useQueryClient();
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
  const openRequests = useQuery({
    queryKey: REQUESTS_QUERY_KEY,
    queryFn: () => facade.requests(false),
  });
  const archivedRequests = useQuery({
    queryKey: ARCHIVED_REQUESTS_QUERY_KEY,
    queryFn: () => facade.requests(true),
    enabled: shown === "archived",
  });
  const requests = shown === "archived" ? archivedRequests : openRequests;
  // Without members.view the page still works and offers a new member only.
  const memberChoices = useQuery({
    queryKey: MEMBER_CHOICES_QUERY_KEY,
    queryFn: () => facade.memberChoices(),
  });
  const decide = useMutation({
    mutationFn: (decision: Decision) => decision.run(),
    onSuccess: (settled, decision) => {
      switch (settled.kind) {
        case "refused":
          return setNotice(settled.result);
        case "done":
          setNotice("none");
          return settle(decision.kind, settled.invitation);
      }
    },
    onError: () => setNotice("failed"),
    onSettled: () => {
      setConfirmArchive("closed");
      setDecision("create");
      setMemberChoice(null);
      resetStatus();
      void queryClient.invalidateQueries({ queryKey: REQUESTS_QUERY_KEY });
      void queryClient.invalidateQueries({
        queryKey: ARCHIVED_REQUESTS_QUERY_KEY,
      });
      void queryClient.invalidateQueries({
        queryKey: MEMBER_CHOICES_QUERY_KEY,
      });
    },
  });
  const settle = (
    kind: Decision["kind"],
    invitation: RegistrationInvitation | null,
  ) => {
    const key = crypto.randomUUID();
    switch (kind) {
      case "archived":
      case "restored":
        return setToast({ kind: "done", key, decision: kind });
      case "created":
        if (invitation === null) {
          return;
        }
        switch (invitation.kind) {
          case "sent":
            return setToast({
              kind: "created",
              key,
              expiresAt: invitation.expiresAt,
            });
          case "not-sent":
            return setInvitation({
              kind: "not-sent",
              reason: invitation.reason,
              link:
                invitation.link === null
                  ? { kind: "withheld" }
                  : { kind: "shown", ...invitation.link },
            });
        }
    }
  };
  const selected = requests.data?.find((request) => request.id === selectedId);
  const choices =
    memberChoices.data === undefined || memberChoices.data === "not-permitted"
      ? undefined
      : memberChoices.data;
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
    list: requests.isPending
      ? { kind: "loading" }
      : requests.isError
        ? { kind: "failed" }
        : {
            kind: "loaded",
            requests: sorted(requests.data.map(entry), filter.order),
          },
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
    busy: decide.isPending ? "pending" : "enabled",
  };

  const run = (
    kind: Decision["kind"],
    action: (id: string) => Promise<Settled>,
  ) => {
    if (selected !== undefined && !decide.isPending) {
      decide.mutate({ kind, run: () => action(selected.id) });
    }
  };
  const create = (memberId: string | null) =>
    run("created", async (id) =>
      created(
        await facade.create(
          id,
          memberId,
          memberId === null ? { statusId, since } : undefined,
        ),
      ),
    );
  function resetStatus() {
    setStatusChoice(null);
    setSince("");
    setSinceChecked(false);
  }
  const decided = (
    kind: "archived" | "restored",
    action: (id: string) => Promise<RegistrationDecisionResult>,
  ) => run(kind, async (id) => settledOf(await action(id)));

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
    onArchiveConfirm: () => decided("archived", (id) => facade.archive(id)),
    onArchiveCancel: () => setConfirmArchive("closed"),
    onRestore: () => decided("restored", (id) => facade.restore(id)),
    onInvitationClose: () => setInvitation({ kind: "closed" }),
  };
}

function created(result: RegistrationCreationResult): Settled {
  switch (result.kind) {
    case "created":
      return { kind: "done", invitation: result.invitation };
    case "email-taken":
    case "member-has-account":
    case "not-permitted":
    case "refused":
      return { kind: "refused", result: result.kind };
  }
}

function settledOf(result: RegistrationDecisionResult): Settled {
  switch (result) {
    case "done":
      return { kind: "done", invitation: null };
    case "email-taken":
    case "member-has-account":
    case "not-permitted":
    case "refused":
      return { kind: "refused", result };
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
