import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../core/result/public-api/request-result";
import type {
  ApplyImportOutcome,
  ColourInput,
  ColourRef,
  Colours,
  DeleteColourOutcome,
  DeleteOutcome,
  ImportFileReason,
  ImportPreview,
  InvalidImportFile,
  Organization,
  OrganizationInput,
  OrganizationLink,
  OrganizationSummary,
  PaletteColour,
  PreviewImportOutcome,
  SaveColourOutcome,
  SaveColourRefusal,
  SaveOutcome,
  SaveRefusal,
} from "../domain/model/organizations";
import type { OrganizationsGateway } from "../domain/ports/organizations-gateway";
import type { components, operations } from "./organizations-api-types";

type JsonOperation = Exclude<
  keyof operations,
  "v1/organizations.import.preview" | "v1/organizations.import.apply"
>;
type Body<Operation extends JsonOperation> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];
type WireColours = NonNullable<Schemas["OrganizationSummary"]["colours"]>;

const UNPROCESSABLE = 422;
/** OrganizationsErrorCode UnknownOrganization of the Organizations API spec. */
const UNKNOWN_ORGANIZATION = 1;
/** OrganizationsErrorCode StillReferenced of the Organizations API spec. */
const STILL_REFERENCED = 7;

/** The OrganizationsErrorCode of saving, by code. */
const SAVE_REFUSALS: ReadonlyMap<number, SaveRefusal> = new Map([
  [UNKNOWN_ORGANIZATION, "unknown-organization"],
  [2, "unknown-colour"],
  [3, "invalid-colours"],
  [4, "invalid-founding-date"],
  [5, "mother-cycle"],
  [6, "invalid-merged-into"],
]);

/** OrganizationsErrorCode UnknownColour of the Organizations API spec. */
const UNKNOWN_COLOUR = 2;
/** OrganizationsErrorCode InUse of the Organizations API spec. */
const IN_USE = 11;

/** The OrganizationsErrorCode of saving a colour, by code. */
const SAVE_COLOUR_REFUSALS: ReadonlyMap<number, SaveColourRefusal> = new Map([
  [UNKNOWN_COLOUR, "unknown-colour"],
  [8, "name-taken"],
  [9, "alias-taken"],
  [10, "invalid-drawing"],
]);

/** The OrganizationsErrorCode of a refused file to import, by code. */
const IMPORT_REFUSALS: ReadonlyMap<number, ImportFileReason> = new Map([
  [12, "not-json"],
  [13, "unknown-format"],
  [14, "unsupported-version"],
  [15, "missing-field"],
  [16, "wrong-type"],
  [17, "invalid-value"],
  [18, "duplicate-key"],
]);

/** The pointer of a refused file to import starts with its part. */
const FILE_POINTER = "/file";

/** Sent once: a repetition could create the organization twice. */
const ONCE = { retries: 0 };

/**
 * The OrganizationsGateway on the Organizations operations of the API
 * (PRD 015). The refusals of saving and deleting get their kinds; every
 * other failure is passed on.
 */
export function createOrganizationsApiGateway(
  rpc: RpcClient,
): OrganizationsGateway {
  return {
    async list(signal): Promise<RequestResult<readonly OrganizationSummary[]>> {
      const body: Body<"v1/organizations.list"> = {};
      const result = await rpc.call<Schemas["OrganizationList"]>(
        "v1/organizations.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.organizations.map(summaryOf) }
        : result;
    },
    async organization(
      slug,
      signal,
    ): Promise<RequestResult<Organization | null>> {
      const body: Body<"v1/organizations.get"> = { slug };
      const result = await rpc.call<Schemas["OrganizationPage"]>(
        "v1/organizations.get",
        body,
        { signal },
      );
      if (result.kind === "success") {
        return {
          kind: "success",
          data: organizationOf(result.data.organization),
        };
      }
      return result.kind === "serverError" &&
        result.status === UNPROCESSABLE &&
        result.code === UNKNOWN_ORGANIZATION
        ? { kind: "success", data: null }
        : result;
    },
    async save(id, organization): Promise<SaveOutcome> {
      const body: Body<"v1/organizations.save"> = {
        id,
        organization: inputOf(organization),
      };
      const result = await rpc.call<Schemas["OrganizationPage"]>(
        "v1/organizations.save",
        body,
        ONCE,
      );
      if (result.kind === "success") {
        return {
          kind: "saved",
          organization: organizationOf(result.data.organization),
        };
      }
      const refusal =
        result.kind === "serverError" && result.status === UNPROCESSABLE
          ? SAVE_REFUSALS.get(result.code ?? 0)
          : undefined;
      return refusal === undefined ? result : { kind: refusal };
    },
    async delete(id): Promise<DeleteOutcome> {
      const body: Body<"v1/organizations.delete"> = { id };
      const result = await rpc.call<unknown>("v1/organizations.delete", body);
      if (result.kind === "success") {
        return { kind: "deleted" };
      }
      if (result.kind !== "serverError" || result.status !== UNPROCESSABLE) {
        return result;
      }
      switch (result.code) {
        case UNKNOWN_ORGANIZATION:
          return { kind: "unknown-organization" };
        case STILL_REFERENCED:
          return { kind: "still-referenced" };
        default:
          return result;
      }
    },
    async colours(signal): Promise<RequestResult<readonly PaletteColour[]>> {
      const body: Body<"v1/organizations.colours.list"> = {};
      const result = await rpc.call<Schemas["ColourList"]>(
        "v1/organizations.colours.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.colours.map(paletteColourOf) }
        : result;
    },
    async saveColour(id, colour): Promise<SaveColourOutcome> {
      const body: Body<"v1/organizations.colours.save"> = {
        id,
        ...colourInputOf(colour),
      };
      const result = await rpc.call<Schemas["SavedColour"]>(
        "v1/organizations.colours.save",
        body,
        ONCE,
      );
      if (result.kind === "success") {
        return { kind: "saved", colour: paletteColourOf(result.data.colour) };
      }
      const refusal =
        result.kind === "serverError" && result.status === UNPROCESSABLE
          ? SAVE_COLOUR_REFUSALS.get(result.code ?? 0)
          : undefined;
      return refusal === undefined ? result : { kind: refusal };
    },
    async previewImport(file): Promise<PreviewImportOutcome> {
      const meta: Schemas["OrganizationsImportMeta"] = {};
      const result = await rpc.upload<Schemas["OrganizationsImportPreview"]>(
        "v1/organizations.import.preview",
        meta,
        file,
      );
      if (result.kind === "success") {
        return { kind: "previewed", preview: previewOf(result.data) };
      }
      return invalidFileOf(result) ?? result;
    },
    async applyImport(file): Promise<ApplyImportOutcome> {
      const meta: Schemas["OrganizationsImportMeta"] = {};
      const result = await rpc.upload<Schemas["OrganizationsImportResult"]>(
        "v1/organizations.import.apply",
        meta,
        file,
        ONCE,
      );
      if (result.kind === "success") {
        return {
          kind: "imported",
          result: {
            added: result.data.added,
            changed: result.data.changed,
            takenOver: result.data.takenOver,
            coloursAdded: [...result.data.coloursAdded],
          },
        };
      }
      return invalidFileOf(result) ?? result;
    },
    async deleteColour(id): Promise<DeleteColourOutcome> {
      const body: Body<"v1/organizations.colours.delete"> = { id };
      const result = await rpc.call<unknown>(
        "v1/organizations.colours.delete",
        body,
      );
      if (result.kind === "success") {
        return { kind: "deleted" };
      }
      if (result.kind !== "serverError" || result.status !== UNPROCESSABLE) {
        return result;
      }
      switch (result.code) {
        case UNKNOWN_COLOUR:
          return { kind: "unknown-colour" };
        case IN_USE:
          return { kind: "in-use" };
        default:
          return result;
      }
    },
  };
}

/** The refusal of a file to import, or null for any other failure. */
function invalidFileOf(
  result: Exclude<RequestResult<unknown>, { kind: "success" }>,
): InvalidImportFile | null {
  if (result.kind !== "serverError" || result.status !== UNPROCESSABLE) {
    return null;
  }
  const reason = IMPORT_REFUSALS.get(result.code ?? 0);
  return reason === undefined
    ? null
    : {
        kind: "invalidFile",
        reason,
        path: importPath(result.errors[0]?.pointer ?? FILE_POINTER),
      };
}

/**
 * The place in the file a pointer below the file's part leads to, as
 * "organizations[12].colours.stripes", "" for the whole file.
 */
function importPath(pointer: string): string {
  const inFile = pointer.startsWith(FILE_POINTER)
    ? pointer.slice(FILE_POINTER.length)
    : pointer;
  return inFile
    .split("/")
    .slice(1)
    .map((segment) => segment.replaceAll("~1", "/").replaceAll("~0", "~"))
    .reduce(
      (path, segment) =>
        /^\d+$/.test(segment)
          ? `${path}[${segment}]`
          : path === ""
            ? segment
            : `${path}.${segment}`,
      "",
    );
}

function previewOf(
  preview: Schemas["OrganizationsImportPreview"],
): ImportPreview {
  return {
    added: preview.added.map(itemOf),
    changed: preview.changed.map((change) => ({
      ...itemOf(change),
      fields: [...change.fields],
    })),
    takenOver: preview.takenOver.map((takeover) => ({
      ...itemOf(takeover),
      cleared: [...takeover.cleared],
    })),
    ambiguous: preview.ambiguous.map(itemOf),
    unchanged: preview.unchanged,
    unknownColours: [...preview.unknownColours],
    unresolved: preview.unresolved.map((reference) => ({
      key: reference.key,
      field: reference.field,
      missing: reference.missing,
    })),
  };
}

function itemOf(item: Schemas["ImportItem"]) {
  return { key: item.key, title: item.title, city: item.city };
}

function colourInputOf(colour: ColourInput) {
  return {
    name: colour.name,
    aliases: [...colour.aliases],
    adjective: colour.adjective,
    invariable: colour.invariable,
    drawing: colour.drawing,
  };
}

function paletteColourOf(colour: Schemas["Colour"]): PaletteColour {
  return {
    id: colour.id,
    name: colour.name,
    aliases: [...colour.aliases],
    adjective: colour.adjective,
    invariable: colour.invariable,
    drawing: colour.drawing,
    usage: colour.usage,
  };
}

function inputOf(
  organization: OrganizationInput,
): Schemas["OrganizationInput"] {
  const { contact, founded, colours } = organization;
  return {
    name: organization.name,
    abbreviation: organization.abbreviation,
    type: organization.type,
    umbrella: organization.umbrella,
    umbrellaNumber: organization.umbrellaNumber,
    city: organization.city,
    addressExtra: contact.addressExtra,
    street: contact.street,
    postalCode: contact.postalCode,
    locality: contact.locality,
    phone: contact.phone,
    email: contact.email,
    website: organization.website,
    founded:
      founded === null
        ? null
        : { year: founded.year, month: founded.month, day: founded.day },
    motto: organization.motto,
    colourVerse: organization.colourVerse,
    anthem: organization.anthem,
    foxVerse: organization.foxVerse,
    status: organization.status,
    motherId: organization.motherId,
    mergedIntoId: organization.mergedIntoId,
    colours:
      colours === null
        ? null
        : {
            stripes: [...colours.stripeIds],
            groundId: colours.groundId,
            percussionTopId: colours.percussionTopId,
            percussionBottomId: colours.percussionBottomId,
          },
  };
}

function organizationOf(organization: Schemas["Organization"]): Organization {
  const { mother, mergedInto, contact, founded } = organization;
  return {
    ...summaryOf(organization),
    founded:
      founded === null
        ? null
        : { year: founded.year, month: founded.month, day: founded.day },
    website: organization.website,
    motto: organization.motto,
    colourVerse: organization.colourVerse,
    anthem: organization.anthem,
    foxVerse: organization.foxVerse,
    mother: mother === null ? null : linkOf(mother),
    mergedInto: mergedInto === null ? null : linkOf(mergedInto),
    daughters: organization.daughters.map(linkOf),
    mergedFrom: organization.mergedFrom.map(linkOf),
    contact:
      contact === null
        ? null
        : {
            addressExtra: contact.addressExtra,
            street: contact.street,
            postalCode: contact.postalCode,
            locality: contact.locality,
            phone: contact.phone,
            email: contact.email,
          },
  };
}

function linkOf(link: Schemas["OrganizationLink"]): OrganizationLink {
  return {
    id: link.id,
    slug: link.slug,
    type: link.type,
    name: link.name,
    city: link.city,
  };
}

function summaryOf(
  organization: Schemas["OrganizationSummary"] | Schemas["Organization"],
): OrganizationSummary {
  return {
    id: organization.id,
    slug: organization.slug,
    type: organization.type,
    name: organization.name,
    abbreviation: organization.abbreviation,
    city: organization.city,
    umbrella: organization.umbrella,
    umbrellaNumber: organization.umbrellaNumber,
    status: organization.status,
    colours:
      organization.colours === null ? null : coloursOf(organization.colours),
  };
}

function coloursOf(
  colours: WireColours | NonNullable<Schemas["Organization"]["colours"]>,
): Colours {
  return {
    stripes: colours.stripes.map(colourOf),
    ground: colours.ground === null ? null : colourOf(colours.ground),
    percussionTop:
      colours.percussionTop === null ? null : colourOf(colours.percussionTop),
    percussionBottom:
      colours.percussionBottom === null
        ? null
        : colourOf(colours.percussionBottom),
  };
}

function colourOf(colour: Schemas["ColourRef"]): ColourRef {
  return {
    id: colour.id,
    name: colour.name,
    adjective: colour.adjective,
    invariable: colour.invariable,
    drawing: colour.drawing,
  };
}
