import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../core/result/public-api/request-result";
import type {
  ColourRef,
  Colours,
  OrganizationSummary,
} from "../domain/model/organizations";
import type { OrganizationsGateway } from "../domain/ports/organizations-gateway";
import type { components, operations } from "./organizations-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];
type WireColours = NonNullable<Schemas["OrganizationSummary"]["colours"]>;

/**
 * The OrganizationsGateway on the Organizations operations of the API
 * (PRD 015). Every failure is passed on.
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
  };
}

function summaryOf(
  organization: Schemas["OrganizationSummary"],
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

function coloursOf(colours: WireColours): Colours {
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
