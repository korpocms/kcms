import type {
  ListDetailsEntry,
  ListInputEntry,
  ListSummaryEntry,
} from "../../domain/public-api/distribution-lists-facade";
import type {
  ListSettingsForm,
  ListSettingsProblems,
  StatusRuleRow,
} from "../views/manage-lists-view";

/** The longest name and description the server takes. */
const MAX_NAME = 100;
const MAX_DESCRIPTION = 200;

/** The settings of a new Verteiler. */
export const EMPTY_SETTINGS_FORM: ListSettingsForm = {
  name: "",
  description: "",
  hidden: false,
};

export const NO_SETTINGS_PROBLEMS: ListSettingsProblems = {
  name: "none",
  description: "none",
};

/** The form filled with the settings of the Verteiler. */
export function settingsFormOf(list: ListSummaryEntry): ListSettingsForm {
  return {
    name: list.name,
    description: list.description ?? "",
    hidden: list.hidden,
  };
}

/**
 * What is wrong with the form before it is sent. Whether another Verteiler
 * has the name the server decides.
 */
export function settingsProblems(form: ListSettingsForm): ListSettingsProblems {
  const name = form.name.trim();
  return {
    name:
      name === "" ? "missing" : [...name].length > MAX_NAME ? "long" : "none",
    description:
      [...form.description.trim()].length > MAX_DESCRIPTION ? "long" : "none",
  };
}

/** Whether the form has any problem. */
export function hasSettingsProblems(problems: ListSettingsProblems): boolean {
  return Object.values(problems).some((problem) => problem !== "none");
}

/**
 * The Verteiler to save with changed settings. It keeps its rules; a new
 * one, without details, starts with "Nie" for every status.
 */
export function inputWithSettings(
  form: ListSettingsForm,
  details: ListDetailsEntry | null,
): ListInputEntry {
  const description = form.description.trim();
  return {
    name: form.name.trim(),
    description: description === "" ? null : description,
    hidden: form.hidden,
    statusRules: details?.statusRules ?? [],
  };
}

/** The Verteiler to save with changed rules. It keeps its settings. */
export function inputWithRules(
  rules: readonly StatusRuleRow[],
  details: ListDetailsEntry,
): ListInputEntry {
  const { name, description, hidden } = details.list;
  return { name, description, hidden, statusRules: rules };
}
