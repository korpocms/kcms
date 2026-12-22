import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  RegistrationDecisionResult,
  RegistrationFacade,
  RegistrationRequest,
} from "../../domain/public-api/registration-facade";
import type {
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

type Decision = {
  readonly kind: "created" | "archived" | "restored";
  readonly run: () => Promise<RegistrationDecisionResult>;
};

const MEMBER_CHOICES_QUERY_KEY = ["registration", "member-choices"] as const;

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
  const [filter, setFilter] = useState<RequestsFilter>(DEFAULT_FILTER);
  const shown = filter.shown;
  const [confirmArchive, setConfirmArchive] =
    useState<RequestsState["confirmArchive"]>("closed");
  const [toast, setToast] = useState<RequestsToast>({ kind: "none" });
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
    onSuccess: (result, decision) => {
      if (result === "done") {
        setNotice("none");
        setToast({
          kind: "done",
          key: crypto.randomUUID(),
          decision: decision.kind,
        });
        return;
      }
      setNotice(result);
    },
    onError: () => setNotice("failed"),
    onSettled: () => {
      setConfirmArchive("closed");
      setDecision("create");
      setMemberChoice(null);
      void queryClient.invalidateQueries({ queryKey: REQUESTS_QUERY_KEY });
      void queryClient.invalidateQueries({
        queryKey: ARCHIVED_REQUESTS_QUERY_KEY,
      });
      void queryClient.invalidateQueries({
        queryKey: MEMBER_CHOICES_QUERY_KEY,
      });
    },
  });
  const selected = requests.data?.find((request) => request.id === selectedId);
  const members = Array.isArray(memberChoices.data) ? memberChoices.data : [];
  const memberId = memberChoice ?? members[0]?.id ?? "";

  const state: RequestsState = {
    filter,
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
    notice,
    confirmArchive,
    toast,
    busy: decide.isPending ? "pending" : "enabled",
  };

  const run = (
    kind: Decision["kind"],
    action: (id: string) => Promise<RegistrationDecisionResult>,
  ) => {
    if (selected !== undefined && !decide.isPending) {
      decide.mutate({ kind, run: () => action(selected.id) });
    }
  };

  return {
    state,
    onSelect: (id: string) => {
      setSelectedId(id);
      setConfirmArchive("closed");
      setReview("closed");
      setDecision("create");
      setMemberChoice(null);
      setNotice("none");
    },
    onFilterChange: (value: RequestsFilter) => {
      if (value.shown === shown) {
        setFilter(value);
        return;
      }
      // Each list has its own default order.
      setFilter({ shown: value.shown, order: DEFAULT_ORDER[value.shown] });
      setSelectedId(undefined);
      setNotice("none");
    },
    onReviewOpenChange: (isOpen: boolean) =>
      setReview(isOpen ? "open" : "closed"),
    onDecisionChange: (value: string) =>
      setDecision(value === "link" || value === "archive" ? value : "create"),
    onMemberChange: setMemberChoice,
    onDecide: () => {
      setReview("closed");
      switch (decision) {
        case "create":
          return run("created", (id) => facade.create(id, null));
        case "link":
          return run("created", (id) => facade.create(id, memberId));
        case "archive":
          return setConfirmArchive("open");
      }
    },
    onArchiveConfirm: () => run("archived", (id) => facade.archive(id)),
    onArchiveCancel: () => setConfirmArchive("closed"),
    onRestore: () => run("restored", (id) => facade.restore(id)),
  };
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

const DEFAULT_ORDER: Record<RequestsShown, RequestsFilter["order"]> = {
  open: "oldest",
  archived: "newest",
};

const DEFAULT_FILTER: RequestsFilter = { shown: "open", order: "oldest" };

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
