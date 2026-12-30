import type {
  ColourChoiceEntry,
  ColoursEntry,
  OrganizationEntry,
  OrganizationInputEntry,
  OrganizationSummaryEntry,
} from "../../domain/public-api/organizations-facade";
import type { FormProblems, OrganizationForm } from "../views/manage-view";

export const NO_PROBLEMS: FormProblems = {
  name: "none",
  city: "none",
  founded: "none",
  mother: "none",
  mergedInto: "none",
};

/** The form of a new organization: empty and active. */
export const EMPTY_FORM: OrganizationForm = {
  name: "",
  abbreviation: "",
  type: "",
  city: "",
  umbrella: "",
  umbrellaNumber: "",
  status: "active",
  foundedDay: "",
  foundedMonth: "",
  foundedYear: "",
  website: "",
  motherId: null,
  mergedIntoId: null,
  addressExtra: "",
  street: "",
  postalCode: "",
  locality: "",
  phone: "",
  email: "",
  motto: "",
  colourVerse: "",
  anthem: "",
  foxVerse: "",
};

/** The form filled with the organization's fields. */
export function formOf(organization: OrganizationEntry): OrganizationForm {
  const contact = organization.contact;
  const founded = organization.founded;
  return {
    name: organization.name,
    abbreviation: organization.abbreviation ?? "",
    type: organization.type ?? "",
    city: organization.city,
    umbrella: organization.umbrella ?? "",
    umbrellaNumber: organization.umbrellaNumber ?? "",
    status: organization.status,
    foundedDay: String(founded?.day ?? ""),
    foundedMonth: String(founded?.month ?? ""),
    foundedYear: String(founded?.year ?? ""),
    website: organization.website ?? "",
    motherId: organization.mother?.id ?? null,
    mergedIntoId: organization.mergedInto?.id ?? null,
    addressExtra: contact?.addressExtra ?? "",
    street: contact?.street ?? "",
    postalCode: contact?.postalCode ?? "",
    locality: contact?.locality ?? "",
    phone: contact?.phone ?? "",
    email: contact?.email ?? "",
    motto: organization.motto ?? "",
    colourVerse: organization.colourVerse ?? "",
    anthem: organization.anthem ?? "",
    foxVerse: organization.foxVerse ?? "",
  };
}

/**
 * What is wrong with the form before it is sent: a blank name or city,
 * and a founding date with a day or month but no year, or with a part
 * that is not a number. Whether the date exists the server decides.
 */
export function formProblems(form: OrganizationForm): FormProblems {
  const parts = [form.foundedDay, form.foundedMonth, form.foundedYear].map(
    (part) => part.trim(),
  );
  const founded = ((): FormProblems["founded"] => {
    if (parts.some((part) => part !== "" && !/^\d+$/.test(part))) {
      return "invalid";
    }
    return parts[2] === "" && parts.some((part) => part !== "")
      ? "year-missing"
      : "none";
  })();
  return {
    name: form.name.trim() === "" ? "missing" : "none",
    city: form.city.trim() === "" ? "missing" : "none",
    founded,
    mother: "none",
    mergedInto: "none",
  };
}

/** Whether the form has any problem. */
export function hasProblems(problems: FormProblems): boolean {
  return Object.values(problems).some((problem) => problem !== "none");
}

/**
 * The organization to save from a form without problems, with the
 * colours it keeps. The organization merged into is kept only with the
 * status merged, as the editor offers it only then.
 */
export function inputOf(
  form: OrganizationForm,
  colours: ColourChoiceEntry | null,
): OrganizationInputEntry {
  const year = form.foundedYear.trim();
  return {
    name: form.name,
    abbreviation: text(form.abbreviation),
    type: text(form.type),
    umbrella: text(form.umbrella),
    umbrellaNumber: text(form.umbrellaNumber),
    city: form.city,
    contact: {
      addressExtra: text(form.addressExtra),
      street: text(form.street),
      postalCode: text(form.postalCode),
      locality: text(form.locality),
      phone: text(form.phone),
      email: text(form.email),
    },
    website: text(form.website),
    founded:
      year === ""
        ? null
        : {
            year: Number(year),
            month: numberOrNull(form.foundedMonth),
            day: numberOrNull(form.foundedDay),
          },
    motto: text(form.motto),
    colourVerse: text(form.colourVerse),
    anthem: text(form.anthem),
    foxVerse: text(form.foxVerse),
    status: form.status,
    motherId: form.motherId,
    mergedIntoId: form.status === "merged" ? form.mergedIntoId : null,
    colours,
  };
}

/** The organization's colours as they are saved again, by their IDs. */
export function colourChoiceOf(
  colours: ColoursEntry | null,
): ColourChoiceEntry | null {
  return colours === null
    ? null
    : {
        stripeIds: colours.stripes.map((stripe) => stripe.id),
        groundId: colours.ground?.id ?? null,
        percussionTopId: colours.percussionTop?.id ?? null,
        percussionBottomId: colours.percussionBottom?.id ?? null,
      };
}

/**
 * The organization of the register with the form's name and city,
 * ignoring case and the spaces around them, if there is one.
 */
export function duplicateOf(
  organizations: readonly OrganizationSummaryEntry[],
  form: OrganizationForm,
): OrganizationSummaryEntry | undefined {
  const key = (name: string, city: string) =>
    `${name.trim().toLocaleLowerCase("de-DE")}\n${city.trim().toLocaleLowerCase("de-DE")}`;
  const wanted = key(form.name, form.city);
  return organizations.find(
    (organization) => key(organization.name, organization.city) === wanted,
  );
}

function text(value: string): string | null {
  return value.trim() === "" ? null : value;
}

function numberOrNull(value: string): number | null {
  return value.trim() === "" ? null : Number(value.trim());
}
