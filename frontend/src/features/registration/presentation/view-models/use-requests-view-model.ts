import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  RegistrationDecisionResult,
  RegistrationFacade,
  RegistrationRequest,
} from "../../domain/public-api/registration-facade";
import {
  NEW_MEMBER,
  type RequestEntry,
  type RequestsShown,
  type RequestsState,
  type RequestsToast,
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
  const [memberChoice, setMemberChoice] = useState<string>(NEW_MEMBER);
  const [shown, setShown] = useState<RequestsShown>("open");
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
      setMemberChoice(NEW_MEMBER);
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

  const state: RequestsState = {
    shown,
    list: requests.isPending
      ? { kind: "loading" }
      : requests.isError
        ? { kind: "failed" }
        : { kind: "loaded", requests: requests.data.map(entry) },
    selected:
      selected === undefined
        ? { kind: "none" }
        : { kind: "request", request: entry(selected) },
    memberChoice,
    members: Array.isArray(memberChoices.data) ? memberChoices.data : [],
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
      setMemberChoice(NEW_MEMBER);
      setNotice("none");
    },
    onShowChange: (value: string) => {
      setShown(value === "archived" ? "archived" : "open");
      setSelectedId(undefined);
      setNotice("none");
    },
    onMemberChange: setMemberChoice,
    onCreate: () =>
      run("created", (id) =>
        facade.create(id, memberChoice === NEW_MEMBER ? null : memberChoice),
      ),
    onArchive: () => setConfirmArchive("open"),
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
