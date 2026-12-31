import { useState } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  AffiliationEntry,
  AffiliationOrganizationEntry,
  AffiliationSaveResult,
  AffiliationsFacade,
} from "../../domain/public-api/affiliations-facade";
import type {
  AffiliationItem,
  AffiliationMark,
  AffiliationProblem,
  AffiliationsSectionState,
  OrganizationChoice,
} from "../views/affiliations-section-view";
import {
  AFFILIATIONS_QUERY_KEY,
  choicesRead,
  profileRead,
} from "./affiliations-queries";

type Dialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly organizationId: string;
      readonly problem: AffiliationProblem;
    };

type OpenState = Extract<AffiliationsSectionState["dialog"], { kind: "open" }>;

const CLOSED: Dialog = { kind: "closed" };

/**
 * The state and actions of the section "Weitere Mitgliedschaften" on a
 * member's profile. It offers to add a membership if the API allows the
 * caller to, and loads the organizations to choose from once the panel
 * opens.
 */
export function useAffiliationsSectionViewModel(
  facade: AffiliationsFacade,
  memberId: string,
  useMarks: (
    organizations: readonly AffiliationOrganizationEntry[],
  ) => ReadonlyMap<string, AffiliationMark>,
) {
  const cache = useReadCache();
  const [dialog, setDialog] = useState<Dialog>(CLOSED);
  const [toast, setToast] = useState<AffiliationsSectionState["toast"]>({
    kind: "none",
  });
  const profile = useRead(profileRead(facade, memberId));
  const choices = useRead(dialog.kind === "open" ? choicesRead(facade) : null);
  const data = latestData(profile);
  const affiliations =
    data?.kind === "visible" ? data.profile.affiliations : [];
  const marks = useMarks(affiliations.map(({ organization }) => organization));

  const save = useChange({
    run: (organizationId: string) => facade.save(memberId, organizationId),
    onOutcome: (outcome, organizationId) => {
      if (outcome.kind !== "saved") {
        setDialog({
          kind: "open",
          ...refusal(outcome, organizationId),
        });
        // What is shown and offered was out of date if it was refused.
        return cache.invalidate(AFFILIATIONS_QUERY_KEY);
      }
      cache.set(profileRead(facade, memberId), {
        kind: "visible",
        profile: outcome.profile,
      });
      setToast((last) => ({
        kind: "saved",
        key: last.kind === "saved" ? last.key + 1 : 1,
      }));
      setDialog(CLOSED);
    },
  });

  const section = ((): AffiliationsSectionState["section"] => {
    switch (profile.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        return profile.data.kind === "hidden"
          ? { kind: "hidden" }
          : {
              kind: "loaded",
              affiliations: affiliations.map((affiliation) =>
                affiliationItem(affiliation, marks),
              ),
              isEditable: profile.data.profile.canEdit,
            };
    }
  })();

  const choicesState = ((): OpenState["choices"] => {
    switch (choices.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        return {
          kind: "loaded",
          organizations: offeredOrganizations(choices.data, affiliations),
        };
    }
  })();

  const submitState = (): OpenState["submitState"] => {
    if (save.isRunning) {
      return "pending";
    }
    return choicesState.kind === "loaded" ? "enabled" : "disabled";
  };

  const state: AffiliationsSectionState = {
    section,
    dialog:
      dialog.kind === "closed"
        ? { kind: "closed" }
        : { ...dialog, choices: choicesState, submitState: submitState() },
    toast,
  };

  return {
    state,
    onAdd: () =>
      setDialog({ kind: "open", organizationId: "", problem: "none" }),
    onOrganizationChange: (organizationId: string) => {
      if (dialog.kind === "open") {
        setDialog({ ...dialog, organizationId, problem: "none" });
      }
    },
    onSubmit: () => {
      if (dialog.kind !== "open" || submitState() !== "enabled") {
        return;
      }
      if (dialog.organizationId === "") {
        setDialog({ ...dialog, problem: "missing-organization" });
        return;
      }
      save.start(dialog.organizationId);
    },
    onClose: () => setDialog(CLOSED),
  };
}

/** The organizations the member does not belong to yet. */
export function offeredOrganizations(
  organizations: readonly AffiliationOrganizationEntry[],
  affiliations: readonly AffiliationEntry[],
): readonly OrganizationChoice[] {
  const taken = new Set(
    affiliations.map(({ organization }) => organization.id),
  );
  return organizations
    .filter(({ id }) => !taken.has(id))
    .map(({ id, name }) => ({ id, name }));
}

/** An affiliation as the section shows it. */
export function affiliationItem(
  affiliation: AffiliationEntry,
  marks: ReadonlyMap<string, AffiliationMark>,
): AffiliationItem {
  const { id, name } = affiliation.organization;
  return {
    id: affiliation.id,
    name,
    period: "",
    mark: marks.get(id) ?? { kind: "colourless" },
  };
}

/**
 * The panel after a save that was not done. An organization that can no
 * longer be chosen is taken back.
 */
function refusal(
  outcome: Exclude<ReportedOutcome<AffiliationSaveResult>, { kind: "saved" }>,
  organizationId: string,
): { organizationId: string; problem: AffiliationProblem } {
  switch (outcome.kind) {
    case "unknown-organization":
    case "already-affiliated":
      return { organizationId: "", problem: outcome.kind };
    case "unknown-member":
      return { organizationId, problem: outcome.kind };
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return { organizationId, problem: "failed" };
  }
}
