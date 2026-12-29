import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  type AddressIssue,
  type AssociationFacade,
  type AssociationSaveOutcome,
  type AssociationSettings,
  type AssociationSettingsProblem,
  addressIssues,
  MAX_ADDRESSES,
  nameIssue,
} from "../../domain/public-api/association-facade";
import type {
  AddressError,
  AddressRow,
  GeneralForm,
  GeneralSettingsState,
} from "../views/general-settings-view";
import { associationNameKey } from "./association-name-query";
import {
  associationSettingsKey,
  associationSettingsQuery,
} from "./association-settings-query";

/**
 * The values being edited, until they are saved or the page is left.
 */
type Draft = {
  readonly name: string;
  readonly mainAddress: string;
  readonly furtherAddresses: readonly DraftAddress[];
};

/** A further address being edited, with the key of its row. */
type DraftAddress = { readonly key: number; readonly value: string };

/** What the backend refused at the last save. */
type Refused = {
  readonly name: boolean;
  /** The indexes in the saved list, the main address at 0. */
  readonly addresses: ReadonlySet<number>;
  readonly list: boolean;
};

const NOTHING_REFUSED: Refused = {
  name: false,
  addresses: new Set(),
  list: false,
};

/**
 * The state and actions of the general settings: the form, and saving
 * with the checks of the backend done first. The address this page was
 * opened with must stay among the addresses, or the backend would refuse
 * the next request.
 */
export function useGeneralSettingsViewModel(facade: AssociationFacade) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [checked, setChecked] = useState(false);
  const [refused, setRefused] = useState<Refused>(NOTHING_REFUSED);
  const [notice, setNotice] = useState<GeneralForm["notice"]>("none");
  const [toast, setToast] = useState<GeneralSettingsState["toast"]>({
    kind: "none",
  });
  const settings = useQuery(associationSettingsQuery(facade));
  const current = facade.currentAddress();

  const save = useMutation({
    mutationFn: (values: Draft): Promise<AssociationSaveOutcome> =>
      facade.saveSettings({ name: values.name, addresses: listOf(values) }),
    onSuccess: (outcome) => {
      switch (outcome.kind) {
        case "saved":
          queryClient.setQueryData(associationSettingsKey, outcome.settings);
          // The menu shows the new name at once.
          queryClient.setQueryData(associationNameKey, outcome.settings.name);
          setDraft(null);
          setChecked(false);
          setRefused(NOTHING_REFUSED);
          setNotice("none");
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

  const loaded = settings.data;
  const values = draft ?? (loaded === undefined ? null : draftOf(loaded));

  const content = ((): GeneralSettingsState["content"] => {
    if (settings.isPending) {
      return { kind: "loading" };
    }
    if (settings.isError || values === null) {
      return { kind: "failed" };
    }
    return {
      kind: "loaded",
      form: formOf(values, current, {
        checked,
        refused,
        notice,
        saving: save.isPending,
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
    state: { content, toast } satisfies GeneralSettingsState,
    onNameChange: (name: string) => edit((draft) => ({ ...draft, name })),
    onMainAddressChange: (mainAddress: string) =>
      edit((draft) => ({ ...draft, mainAddress })),
    onAddressChange: (index: number, value: string) =>
      edit((draft) => ({
        ...draft,
        furtherAddresses: draft.furtherAddresses.map((address, at) =>
          at === index ? { ...address, value } : address,
        ),
      })),
    onAddAddress: () =>
      edit((draft) => ({
        ...draft,
        furtherAddresses: [
          ...draft.furtherAddresses,
          {
            key: Math.max(-1, ...draft.furtherAddresses.map((a) => a.key)) + 1,
            value: "",
          },
        ],
      })),
    onRemoveAddress: (index: number) =>
      edit((draft) => ({
        ...draft,
        furtherAddresses: draft.furtherAddresses.filter(
          (_, at) => at !== index,
        ),
      })),
    onSave: () => {
      if (values === null || save.isPending) {
        return;
      }
      setChecked(true);
      if (hasErrors(values, current)) {
        setNotice("rejected");
        return;
      }
      save.mutate(values);
    },
  };
}

function draftOf(settings: AssociationSettings): Draft {
  const [mainAddress = "", ...further] = settings.addresses;
  return {
    name: settings.name ?? "",
    mainAddress,
    furtherAddresses: further.map((value, key) => ({ key, value })),
  };
}

/**
 * The addresses to save, the main address first. Without any address the
 * list is empty.
 */
function listOf(values: Draft): readonly string[] {
  const further = values.furtherAddresses.map((address) => address.value);
  return values.mainAddress.trim() === "" && further.length === 0
    ? []
    : [values.mainAddress, ...further];
}

function formOf(
  values: Draft,
  current: string,
  status: {
    readonly checked: boolean;
    readonly refused: Refused;
    readonly notice: GeneralForm["notice"];
    readonly saving: boolean;
  },
): GeneralForm {
  const local = status.checked
    ? addressIssues(listOf(values), current)
    : { addresses: new Map<number, AddressIssue>(), list: "none" as const };
  const refused = status.refused;
  const error = (index: number): AddressError => {
    if (index === 0 && status.checked && values.mainAddress.trim() === "") {
      return listOf(values).length === 0 ? "none" : "required";
    }
    return (
      local.addresses.get(index) ??
      (refused.addresses.has(index) ? "refused" : "none")
    );
  };
  const rows = values.furtherAddresses.map(
    (address, index): AddressRow => ({
      key: String(address.key),
      value: address.value,
      error: error(index + 1),
    }),
  );
  return {
    name: values.name,
    nameState: values.name.trim() === "" ? "empty" : "set",
    nameError:
      (status.checked && nameIssue(values.name) === "invalid") || refused.name
        ? "invalid"
        : "none",
    mainAddress: values.mainAddress,
    mainAddressState: values.mainAddress.trim() === "" ? "missing" : "set",
    mainAddressError: error(0),
    furtherAddresses:
      rows.length === 0 ? { kind: "none" } : { kind: "listed", rows },
    addressesError:
      local.list === "locks-out" || refused.list
        ? { kind: "locks-out", current }
        : { kind: "none" },
    addAddress:
      values.furtherAddresses.length + 1 >= MAX_ADDRESSES
        ? "disabled"
        : "enabled",
    notice: status.notice,
    saveState: status.saving ? "pending" : "enabled",
  };
}

function hasErrors(values: Draft, current: string): boolean {
  const issues = addressIssues(listOf(values), current);
  return (
    nameIssue(values.name) === "invalid" ||
    issues.addresses.size > 0 ||
    issues.list === "locks-out"
  );
}

function refusedOf(problems: readonly AssociationSettingsProblem[]): Refused {
  let name = false;
  const addresses = new Set<number>();
  let list = false;
  for (const problem of problems) {
    switch (problem.kind) {
      case "name":
        name = true;
        break;
      case "address":
        addresses.add(problem.index);
        break;
      case "addresses":
        list = true;
        break;
      case "settings":
        break;
    }
  }
  return { name, addresses, list };
}
