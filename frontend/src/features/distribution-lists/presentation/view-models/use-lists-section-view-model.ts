import { useState } from "react";
import type { ReadState } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  DistributionListsFacade,
  ListChoiceOutcome,
  ListsProfileEntry,
  ListsProfileResult,
  ProfileListEntry,
} from "../../domain/public-api/distribution-lists-facade";
import type {
  ListsSectionNotice,
  ListsSectionRow,
  ListsSectionState,
} from "../views/lists-section-view";
import { createChoiceSaver, type Wishes } from "./choice-saver";
import {
  DISTRIBUTION_LISTS_KEY,
  profileRead,
} from "./distribution-list-queries";

const NO_WISHES: Wishes = new Map();

/**
 * The state and actions of the section "Verteiler" on a member's profile.
 * A switch moves at once and is saved in the background; if the server
 * refuses, it goes back to what the server says.
 */
export function useListsSectionViewModel(
  facade: DistributionListsFacade,
  memberId: string,
) {
  const cache = useReadCache();
  const [saver] = useState(createChoiceSaver);
  const [wishes, setWishes] = useState<Wishes>(NO_WISHES);
  const [notice, setNotice] = useState<ListsSectionNotice>("none");
  const [toast, setToast] = useState<ListsSectionState["toast"]>({
    kind: "none",
  });
  const profile = useRead(profileRead(facade, memberId));
  const save = useChange({
    // The member is an input: the page may show another one meanwhile.
    run: (id: string) =>
      saver.run((listId, on) => facade.saveChoice(id, listId, on)),
    onOutcome: (outcome, id) => {
      if (outcome.kind === "saved") {
        cache.set(profileRead(facade, id), {
          kind: "visible",
          profile: outcome.profile,
        });
        setToast((last) => ({
          kind: "saved",
          key: last.kind === "saved" ? last.key + 1 : 1,
        }));
      }
      setNotice(noticeOf(outcome));
      setWishes(saver.unconfirmed());
    },
    // Also after a refusal: what is shown was out of date then.
    onSettled: () => cache.invalidate(DISTRIBUTION_LISTS_KEY),
  });
  const state: ListsSectionState = {
    section: sectionOf(profile, wishes),
    notice,
    toast,
  };
  return {
    state,
    onSwitch: (listId: string, on: boolean) => {
      const starts = saver.want(listId, on);
      setWishes(saver.unconfirmed());
      setNotice("none");
      if (starts) {
        save.start(memberId);
      }
    },
  };
}

/**
 * The section with the wishes the server has not confirmed yet. Without a
 * Verteiler there is nothing to show.
 */
export function sectionOf(
  profile: ReadState<ListsProfileResult>,
  wishes: Wishes,
): ListsSectionState["section"] {
  switch (profile.kind) {
    case "idle":
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed" };
    case "loaded":
      return profile.data.kind === "hidden" ||
        profile.data.profile.lists.length === 0
        ? { kind: "hidden" }
        : { kind: "loaded", rows: rowsOf(profile.data.profile, wishes) };
  }
}

function rowsOf(
  profile: ListsProfileEntry,
  wishes: Wishes,
): readonly ListsSectionRow[] {
  return profile.lists.map((list) => ({
    id: list.id,
    name: list.name,
    description: list.description ?? undefined,
    standing:
      profile.editable && list.control === "switch"
        ? { kind: "switch", isOn: wishes.get(list.id) ?? list.on }
        : { kind: "text", text: standingText(profile.own, list) },
  }));
}

function standingText(
  own: boolean,
  list: ProfileListEntry,
): Extract<ListsSectionRow["standing"], { kind: "text" }>["text"] {
  const text = `${own ? "own" : "other"}-${list.on ? "on" : "off"}` as const;
  return list.reason === "by_hand" ? `${text}-by-hand` : text;
}

/** What the section says about a choice that was not saved. */
export function noticeOf(
  outcome: ReportedOutcome<ListChoiceOutcome>,
): ListsSectionNotice {
  switch (outcome.kind) {
    case "saved":
      return "none";
    case "not-allowed":
    case "unknown-list":
      return "outdated";
    case "unknown-member":
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}
