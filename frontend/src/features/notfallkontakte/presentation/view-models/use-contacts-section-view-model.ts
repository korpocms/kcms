import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type {
  ContactView,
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

const queryKey = (memberId: string) =>
  ["notfallkontakte", "profile", memberId] as const;

/**
 * The state and actions of the emergency contacts section on a member's
 * profile. It shows its edit button if the API allows the caller to
 * change the contacts.
 */
export function useContactsSectionViewModel(
  facade: NotfallkontakteFacade,
  memberId: string,
) {
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<Dialog>(CLOSED);
  // New contacts have no ID yet, so React tells them apart by this.
  const [nextKey, setNextKey] = useState(1);
  const [toast, setToast] = useState<ContactsSectionState["toast"]>({
    kind: "none",
  });
  const profile = useQuery({
    queryKey: queryKey(memberId),
    queryFn: () => facade.profile(memberId),
  });

  const save = useMutation({
    mutationFn: (contacts: readonly Draft[]): Promise<ContactsSaveResult> =>
      facade.saveContacts(memberId, contacts),
    onSuccess: (result, contacts) => {
      switch (result.kind) {
        case "nameMissing":
        case "tooLong":
        case "emailMalformed":
        case "unknownContact":
        case "unknownMember":
        case "tooManyContacts":
          setDialog({ kind: "open", contacts, problem: result.kind });
          return;
        case "saved":
          queryClient.setQueryData(queryKey(memberId), {
            kind: "visible",
            profile: result.profile,
          });
          setToast((last) => ({
            kind: "saved",
            key: last.kind === "saved" ? last.key + 1 : 1,
          }));
          setDialog(CLOSED);
      }
    },
    onError: (_error, contacts) =>
      setDialog({ kind: "open", contacts, problem: "failed" }),
  });

  const section = ((): ContactsSectionState["section"] => {
    if (profile.isPending) {
      return { kind: "loading" };
    }
    if (profile.isError) {
      return { kind: "failed" };
    }
    switch (profile.data.kind) {
      case "hidden":
        return { kind: "hidden" };
      case "visible":
        return {
          kind: "loaded",
          contacts: profile.data.profile.contacts.map((contact) => ({
            id: contact.id,
            name: contact.name,
            details: detailsOf(contact),
          })),
          isEditable: profile.data.profile.canEdit,
        };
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
            submitState: save.isPending ? "pending" : "enabled",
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
      const current =
        profile.data?.kind === "visible" ? profile.data.profile.contacts : [];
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
        save.mutate(dialog.contacts);
      }
    },
    onClose: () => setDialog(CLOSED),
  };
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
