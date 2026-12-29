import { useState } from "react";
import { defineRead, latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import {
  type ReportedOutcome,
  useChange,
} from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  ContactView,
  ContactsProfileResult,
  ContactsSaveResult,
  NotfallkontakteFacade,
} from "../../domain/public-api/notfallkontakte-facade";
import type {
  ContactDetail,
  ContactField,
  ContactRow,
  ContactsProblem,
  ContactsSectionState,
} from "../views/contacts-section-view";

/** As many contacts as the server keeps for one member. */
const MAX_CONTACTS = 20;

type Draft = Omit<ContactRow, "isNameMissing"> & {
  readonly id: string | null;
};

type Dialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly contacts: readonly Draft[];
      readonly problem: ContactsProblem;
    };

const CLOSED: Dialog = { kind: "closed" };

const profileRead = (facade: NotfallkontakteFacade, memberId: string) =>
  defineRead({
    key: ["notfallkontakte", "profile", memberId],
    run: (signal) => facade.profile(memberId, signal),
  });

/**
 * The state and actions of the emergency contacts section on a member's
 * profile. It shows its edit button if the API allows the caller to
 * change the contacts.
 */
export function useContactsSectionViewModel(
  facade: NotfallkontakteFacade,
  memberId: string,
) {
  const cache = useReadCache();
  const [dialog, setDialog] = useState<Dialog>(CLOSED);
  // New contacts have no ID yet, so React tells them apart by this.
  const [nextKey, setNextKey] = useState(1);
  const [toast, setToast] = useState<ContactsSectionState["toast"]>({
    kind: "none",
  });
  const profile = useRead(profileRead(facade, memberId));

  const save = useChange({
    run: (contacts: readonly Draft[]) =>
      facade.saveContacts(memberId, contacts),
    onOutcome: (outcome, contacts) => {
      if (outcome.kind !== "saved") {
        setDialog({ kind: "open", contacts, problem: problemOf(outcome) });
        return;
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

  const section = ((): ContactsSectionState["section"] => {
    switch (profile.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        return loadedSection(profile.data);
    }
  })();

  const state: ContactsSectionState = {
    section,
    dialog:
      dialog.kind === "closed"
        ? { kind: "closed" }
        : {
            kind: "open",
            contacts: dialog.contacts.map((contact) => ({
              ...contact,
              isNameMissing:
                dialog.problem === "nameMissing" && contact.name.trim() === "",
            })),
            problem: dialog.problem,
            submitState: save.isRunning ? "pending" : "enabled",
            addState:
              dialog.contacts.length < MAX_CONTACTS ? "enabled" : "disabled",
          },
    toast,
  };

  const edit = (change: (contacts: readonly Draft[]) => readonly Draft[]) =>
    setDialog((current) =>
      current.kind === "open"
        ? { kind: "open", contacts: change(current.contacts), problem: "none" }
        : current,
    );

  return {
    state,
    onEdit: () => {
      const data = latestData(profile);
      const current = data?.kind === "visible" ? data.profile.contacts : [];
      setDialog({
        kind: "open",
        contacts: current.map((contact) => ({
          key: contact.id,
          id: contact.id,
          name: contact.name,
          phone: contact.phone ?? "",
          email: contact.email ?? "",
          comment: contact.comment ?? "",
        })),
        problem: "none",
      });
    },
    onChange: (key: string, field: ContactField, value: string) =>
      edit((contacts) =>
        contacts.map((contact) =>
          contact.key === key ? { ...contact, [field]: value } : contact,
        ),
      ),
    onAdd: () => {
      setNextKey((key) => key + 1);
      edit((contacts) => [
        ...contacts,
        {
          key: `new-${nextKey}`,
          id: null,
          name: "",
          phone: "",
          email: "",
          comment: "",
        },
      ]);
    },
    onRemove: (key: string) =>
      edit((contacts) => contacts.filter((contact) => contact.key !== key)),
    onSubmit: () => {
      if (dialog.kind === "open") {
        save.start(dialog.contacts);
      }
    },
    onClose: () => setDialog(CLOSED),
  };
}

function loadedSection(
  result: ContactsProfileResult,
): ContactsSectionState["section"] {
  switch (result.kind) {
    case "hidden":
      return { kind: "hidden" };
    case "visible":
      return {
        kind: "loaded",
        contacts: result.profile.contacts.map((contact) => ({
          id: contact.id,
          name: contact.name,
          details: detailsOf(contact),
        })),
        isEditable: result.profile.canEdit,
      };
  }
}

function problemOf(
  outcome: Exclude<ReportedOutcome<ContactsSaveResult>, { kind: "saved" }>,
): ContactsProblem {
  switch (outcome.kind) {
    case "nameMissing":
    case "tooLong":
    case "emailMalformed":
    case "unknownContact":
    case "unknownMember":
    case "tooManyContacts":
      return outcome.kind;
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
      return "failed";
  }
}

/**
 * The values of a contact that are given, with a call link for the phone
 * number and a mail link for the address.
 */
function detailsOf(contact: ContactView): readonly ContactDetail[] {
  const details: ContactDetail[] = [];
  if (contact.phone !== null) {
    details.push({
      kind: "phone",
      value: contact.phone,
      href: `tel:${contact.phone.replace(/[^+\d]/g, "")}`,
    });
  }
  if (contact.email !== null) {
    details.push({
      kind: "email",
      value: contact.email,
      href: `mailto:${contact.email}`,
    });
  }
  if (contact.comment !== null) {
    details.push({ kind: "comment", value: contact.comment });
  }
  return details;
}
