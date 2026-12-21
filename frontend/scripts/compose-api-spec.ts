/**
 * Composes the root of the first-party API spec (ADR 029): the header in
 * backend/src/App/Presentation/openapi.yaml plus a reference to every
 * path, <Feature>Permission and <Feature>ErrorCode schema, and security
 * scheme in backend/src/Features/<Feature>/Presentation/Api/openapi.yaml.
 * Writes tools/openapi/dist/openapi.yaml for Redocly CLI, the generator,
 * and the architecture rules.
 *
 * Usage: node scripts/compose-api-spec.ts
 */
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseYaml, stringifyYaml } from "@redocly/openapi-core";

const repositoryRoot = path.resolve(import.meta.dirname, "../..");
const header = path.join(
  repositoryRoot,
  "backend/src/App/Presentation/openapi.yaml",
);
const output = path.join(repositoryRoot, "tools/openapi/dist/openapi.yaml");

type Json = Record<string, unknown>;

const root = parseYaml(readFileSync(header, "utf8")) as Json;
const paths: Json = {};
const schemas: Json = {};
const securitySchemes: Json = {};
const errors: string[] = [];

const featureSpecs = globSync(
  "backend/src/Features/*/Presentation/Api/openapi.yaml",
  {
    cwd: repositoryRoot,
  },
).sort();
for (const spec of featureSpecs) {
  const feature = spec.split("/")[3];
  const document = parseYaml(
    readFileSync(path.join(repositoryRoot, spec), "utf8"),
  ) as Json;
  const reference = (pointer: string): Json => ({
    $ref: `${path.relative(path.dirname(output), path.join(repositoryRoot, spec))}#${pointer}`,
  });
  const add = (target: Json, name: string, pointer: string): void => {
    if (name in target) {
      errors.push(`${spec}: ${pointer} is already defined by another spec.`);
    }
    target[name] = reference(pointer);
  };

  for (const route of Object.keys((document.paths ?? {}) as Json)) {
    add(paths, route, `/paths/${pointerSegment(route)}`);
  }
  const components = (document.components ?? {}) as Json;
  // The bundle keeps only what the root references; other schemas come
  // in through the operations that use them.
  for (const name of [`${feature}Permission`, `${feature}ErrorCode`]) {
    if (name in ((components.schemas ?? {}) as Json)) {
      add(schemas, name, `/components/schemas/${name}`);
    }
  }
  for (const name of Object.keys((components.securitySchemes ?? {}) as Json)) {
    add(securitySchemes, name, `/components/securitySchemes/${name}`);
  }
}

if (errors.length > 0) {
  for (const error of errors) {
    console.error(`error: ${error}`);
  }
  process.exit(1);
}

root.paths = paths;
root.components = { securitySchemes, schemas };
mkdirSync(path.dirname(output), { recursive: true });
writeFileSync(
  output,
  `# Composed by frontend/scripts/compose-api-spec.ts. Do not edit; change the specs in backend/src.\n${stringifyYaml(root)}`,
);
console.log(
  `Composed ${featureSpecs.length} feature specs into ${path.relative(repositoryRoot, output)}.`,
);

/** Escapes a JSON pointer segment (RFC 6901). */
function pointerSegment(segment: string): string {
  return segment.replaceAll("~", "~0").replaceAll("/", "~1");
}
