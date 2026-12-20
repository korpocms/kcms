import path from "node:path";
import { bundle, createConfig } from "@redocly/openapi-core";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";

/** `/v<n>/<feature>.<operation>`, names in lower camel case (ADR 032). */
const OPERATION_PATH = /^\/v[1-9]\d*\/[a-z][a-zA-Z0-9]*(\.[a-z][a-zA-Z0-9]*)+$/;

const PLUGIN_PATH = /^\/plugins(\/|$)/;

const HTTP_METHODS = new Set([
  "get",
  "put",
  "post",
  "delete",
  "options",
  "head",
  "patch",
  "trace",
  "query",
]);

/** The JSON Schema keywords the generator supports (ADR 029). */
const SCHEMA_KEYWORDS = new Set([
  "type",
  "properties",
  "required",
  "additionalProperties",
  "items",
  "enum",
  "minLength",
  "maxLength",
  "pattern",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "minItems",
  "maxItems",
  "format",
  "$ref",
  "title",
  "description",
  "deprecated",
  "examples",
]);

const FORMATS = new Set(["date", "date-time", "email"]);

const TYPES = new Set([
  "string",
  "integer",
  "number",
  "boolean",
  "array",
  "object",
]);

/** The vendor extensions an ADR defines (ADR 029). */
const EXTENSIONS = new Set(["x-enum-varnames", "x-kcms-visitor-grantable"]);

const SCHEMA_REF = /^#\/components\/schemas\/[^/]+$/;

/** Keys whose values are example data, not part of the description. */
const EXAMPLE_KEYS = new Set(["example", "examples"]);

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

/**
 * ARCH-18: the first-party OpenAPI spec follows the RPC conventions of
 * ADR 032 and uses only the schema keywords the generator of ADR 029
 * supports. Redocly bundles the spec; this rule checks the bundled
 * document.
 */
const rule: ArchitectureRule = {
  name: "OperationsFollowRpcConventions",
  matrixId: "ARCH-18",
  message: {
    rule: "Every operation in api/openapi.yaml is a single POST to /v<n>/<feature>.<operation> whose operationId is the path without its leading slash, every object schema sets additionalProperties: false, and schemas use only the keywords, formats, references, and vendor extensions listed in ADR 029.",
    why: "Operations map one to one to facade methods and are versioned one by one (ADR 032). The PHP hydrators and TypeScript types are generated from the spec, so a keyword the generator does not implement would be silently ignored, and an open object would let unknown fields into requests or undocumented fields out of responses (ADR 029).",
    howToFix:
      "Rename the path to /v<n>/<feature>.<operation> in lower camel case, keep only its post operation, set its operationId to the path without the leading slash, add additionalProperties: false to every object schema, and replace unsupported keywords with supported ones. Plugin operations live in the plugin's own spec. A new keyword, format, or extension needs an ADR change and generator support first.",
    bad: `paths:
  /v1/members/{id}:
    get:
      responses:
        "200":
          content:
            application/json:
              schema:
                oneOf: [...]`,
    good: `paths:
  /v1/members.get:
    post:
      operationId: v1/members.get
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                memberId: { type: integer, minimum: 1 }
              required: [memberId]
              additionalProperties: false`,
  },
  async check(context) {
    const file = path
      .relative(context.repositoryRoot, context.apiSpec)
      .split(path.sep)
      .join("/");
    const violations: Violation[] = [];
    const report = (pointer: string, detail: string): void => {
      violations.push({ file: `${file}${pointer}`, detail });
    };

    const result = await bundle({
      ref: context.apiSpec,
      config: await createConfig({}),
      componentRenamingConflicts: "error",
    });
    for (const problem of result.problems) {
      const pointer = problem.location[0]?.pointer ?? "#";
      report(pointer, `cannot be bundled: ${problem.message}`);
    }

    const document = result.bundle.parsed as Json;
    if (!isObject(document)) {
      report("#", "is not an OpenAPI document");
      return violations;
    }
    checkPaths(document.paths, report);
    walkDocument(document, "#", report);
    return violations;
  },
};

export default rule;

type Report = (pointer: string, detail: string) => void;

function checkPaths(paths: Json | undefined, report: Report): void {
  if (!isObject(paths)) {
    return;
  }
  for (const [route, item] of Object.entries(paths)) {
    const pointer = `#/paths/${escapePointer(route)}`;
    if (PLUGIN_PATH.test(route)) {
      report(
        pointer,
        "is a plugin path; plugin operations live in the plugin's own spec, not in the first-party spec",
      );
      continue;
    }
    if (!OPERATION_PATH.test(route)) {
      report(
        pointer,
        "does not match /v<n>/<feature>.<operation> with names in lower camel case",
      );
    }
    if (!isObject(item)) {
      continue;
    }
    const methods = Object.keys(item).filter((key) => HTTP_METHODS.has(key));
    for (const method of methods.filter((method) => method !== "post")) {
      report(
        `${pointer}/${method}`,
        `uses ${method.toUpperCase()}; every operation is a POST`,
      );
    }
    if (!methods.includes("post")) {
      report(pointer, "has no post operation");
    } else {
      checkOperationId(route, item.post, `${pointer}/post`, report);
    }
  }
}

/** The operationId is the path without its leading slash (ADR 032). */
function checkOperationId(
  route: string,
  operation: Json | undefined,
  pointer: string,
  report: Report,
): void {
  const expected = route.slice(1);
  const operationId = isObject(operation) ? operation.operationId : undefined;
  if (operationId === undefined) {
    report(pointer, `has no operationId; use "${expected}"`);
  } else if (operationId !== expected) {
    report(
      `${pointer}/operationId`,
      `is ${JSON.stringify(operationId)}; use the path without its leading slash, "${expected}"`,
    );
  }
}

/**
 * Walks the parts of the document outside schemas and hands every schema
 * to walkSchema. References are not followed: their targets are walked
 * where they are defined.
 */
function walkDocument(node: Json, pointer: string, report: Report): void {
  if (Array.isArray(node)) {
    node.forEach((child, index) => {
      walkDocument(child, `${pointer}/${index}`, report);
    });
    return;
  }
  if (!isObject(node)) {
    return;
  }
  for (const [key, child] of Object.entries(node)) {
    const childPointer = `${pointer}/${escapePointer(key)}`;
    if (key.startsWith("x-")) {
      checkExtension(key, childPointer, report);
    } else if (EXAMPLE_KEYS.has(key)) {
      // Example values are data, not part of the description.
    } else if (key === "schema") {
      walkSchema(child, childPointer, report);
    } else if (pointer === "#/components" && key === "schemas") {
      if (isObject(child)) {
        for (const [name, schema] of Object.entries(child)) {
          walkSchema(schema, `${childPointer}/${escapePointer(name)}`, report);
        }
      }
    } else {
      walkDocument(child, childPointer, report);
    }
  }
}

function walkSchema(schema: Json, pointer: string, report: Report): void {
  if (!isObject(schema)) {
    report(pointer, "is not a schema object");
    return;
  }
  for (const key of Object.keys(schema)) {
    if (key.startsWith("x-")) {
      checkExtension(key, `${pointer}/${escapePointer(key)}`, report);
    } else if (!SCHEMA_KEYWORDS.has(key)) {
      report(
        `${pointer}/${escapePointer(key)}`,
        `uses the unsupported keyword "${key}"`,
      );
    }
  }

  const { type, format, additionalProperties, $ref } = schema;
  if (type !== undefined && !isSupportedType(type)) {
    report(
      `${pointer}/type`,
      `has type ${JSON.stringify(type)}; use a single type or [<type>, "null"]`,
    );
  }
  if (
    format !== undefined &&
    !(typeof format === "string" && FORMATS.has(format))
  ) {
    report(
      `${pointer}/format`,
      `uses the unsupported format ${JSON.stringify(format)}`,
    );
  }
  if (
    $ref !== undefined &&
    !(typeof $ref === "string" && SCHEMA_REF.test($ref))
  ) {
    report(
      `${pointer}/$ref`,
      `references ${JSON.stringify($ref)}; references point only to #/components/schemas/<name>`,
    );
  }
  if (
    (isObjectSchema(schema) || additionalProperties !== undefined) &&
    additionalProperties !== false
  ) {
    report(pointer, "is an object schema without additionalProperties: false");
  }

  if (isObject(schema.properties)) {
    for (const [name, property] of Object.entries(schema.properties)) {
      walkSchema(
        property,
        `${pointer}/properties/${escapePointer(name)}`,
        report,
      );
    }
  }
  if (schema.items !== undefined) {
    walkSchema(schema.items, `${pointer}/items`, report);
  }
}

function checkExtension(key: string, pointer: string, report: Report): void {
  if (!EXTENSIONS.has(key)) {
    report(pointer, `uses the vendor extension "${key}", which no ADR defines`);
  }
}

function isSupportedType(type: Json): boolean {
  if (typeof type === "string") {
    return TYPES.has(type);
  }
  return (
    Array.isArray(type) &&
    type.length === 2 &&
    typeof type[0] === "string" &&
    TYPES.has(type[0]) &&
    type[1] === "null"
  );
}

function isObjectSchema(schema: JsonObject): boolean {
  const { type } = schema;
  return (
    type === "object" ||
    (Array.isArray(type) && type.includes("object")) ||
    schema.properties !== undefined
  );
}

function isObject(value: Json | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Escapes a key for a JSON pointer (RFC 6901). */
function escapePointer(key: string): string {
  return key.replaceAll("~", "~0").replaceAll("/", "~1");
}
