import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * The TypeScript graph of the dependency allow-list
 * (docs/architecture/dependencies.json, ADR 026), parsed strictly. Mirrors
 * the PHP classes in tools/architecture/src/AllowList/.
 */

const RUNTIMES = ["php", "typescript"] as const;
const VERSION = 1;
const FEATURE = "{feature}";
const CORE = "{core}";
const LAYER_SELECTOR = "core:layer:";
const CORE_SELECTOR = "core:";
const PACKAGE_SELECTOR = "package:";

/**
 * A directory pattern relative to the graph root. A direct unit covers only
 * the files directly in that directory.
 */
export type UnitDefinition = {
  readonly id: string;
  readonly pathPattern: string;
  readonly direct: boolean;
};

/**
 * A core module. A restricted module is not part of "core:layer:" selectors.
 */
export type CoreModule = {
  readonly name: string;
  readonly layer: string;
  readonly restricted: boolean;
  readonly uses: readonly string[];
  readonly packages: readonly string[];
};

/**
 * A package outside the module graph, identified by a PHP namespace or a
 * TypeScript module name. A TypeScript package can be split into layers.
 */
export type PackageDefinition = {
  readonly id: string;
  readonly path: string;
  readonly namespace: string | null;
  readonly module: string | null;
  readonly layers: ReadonlyMap<string, PackageLayer>;
};

/**
 * A layer of a package: a unit with the ID "<package>.<name>" and a path
 * relative to the package path. It may use the layers of its own package
 * named in "uses". Units outside the package may use only exported layers.
 */
export type PackageLayer = {
  readonly id: string;
  readonly packageId: string;
  readonly name: string;
  readonly path: string;
  readonly uses: readonly string[];
  readonly exported: boolean;
};

export type Graph = {
  readonly root: string;
  readonly namespace: string | null;
  readonly units: readonly UnitDefinition[];
  readonly coreModules: ReadonlyMap<string, CoreModule>;
  readonly packages: ReadonlyMap<string, PackageDefinition>;
  readonly allow: ReadonlyMap<string, readonly string[]>;
};

/**
 * The unit a file belongs to, with the feature or core module it is in.
 */
export type ResolvedUnit = {
  readonly unitId: string;
  readonly feature: string | null;
  readonly core: string | null;
};

/**
 * Something a unit may depend on. A unit target with a null feature
 * matches that unit in every feature, which is how app units see features.
 * A package target is an unlayered package or a layer of a package.
 */
export type Target =
  | {
      readonly kind: "unit";
      readonly unitId: string;
      readonly feature: string | null;
      readonly core: string | null;
    }
  | { readonly kind: "package"; readonly id: string };

export type Edge = { readonly from: string; readonly to: string };

type JsonObject = Record<string, unknown>;

export function loadGraph(
  allowListPath: string,
  runtime: (typeof RUNTIMES)[number],
): Graph {
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(allowListPath, "utf8"));
  } catch (cause) {
    throw new Error(`Allow-list "${allowListPath}" cannot be read.`, {
      cause,
    });
  }

  try {
    const graph = parseAllowList(data).get(runtime);
    if (graph === undefined) {
      throw new Error(`Allow-list has no graph for runtime "${runtime}".`);
    }
    return graph;
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    throw new Error(`Allow-list "${allowListPath}" is malformed: ${reason}`, {
      cause,
    });
  }
}

export function parseAllowList(data: unknown): Map<string, Graph> {
  const root = object(
    data,
    "allow-list",
    ["description", "version", "graphs"],
    ["description", "version", "graphs"],
  );
  string(root.description, "description");
  if (root.version !== VERSION) {
    throw new Error(`Field "version" must be ${VERSION}.`);
  }

  const graphs = new Map<string, Graph>();
  for (const [runtime, graph] of Object.entries(
    object(root.graphs, "graphs", [], [...RUNTIMES]),
  )) {
    graphs.set(runtime, parseGraph(runtime, graph, `graphs.${runtime}`));
  }
  return graphs;
}

/**
 * The declared dependencies as an abstract graph for cycle detection.
 * Features collapse into their units; each core module is split into a
 * public API node and an internal node. Package layers are nodes with
 * edges to the layers they use.
 */
export function expandedEdges(graph: Graph): Edge[] {
  const edges = new Map<string, Edge>();
  const add = (from: string, to: string) => {
    edges.set(`${from}\0${to}`, { from, to });
  };

  for (const [from, selectors] of graph.allow) {
    for (const selector of selectors) {
      for (const target of selectorTargets(graph, from, selector)) {
        add(from, nodeOf(target));
      }
    }
  }

  for (const module of graph.coreModules.values()) {
    const publicApi = corePublicApiNode(module.name);
    add(publicApi, coreInternalNode(module.name));
    for (const target of coreModuleTargets(graph, module)) {
      add(publicApi, nodeOf(target));
      add(coreInternalNode(module.name), nodeOf(target));
    }
  }

  for (const definition of graph.packages.values()) {
    for (const layer of definition.layers.values()) {
      for (const target of layerTargets(definition, layer)) {
        add(layer.id, nodeOf(target));
      }
    }
  }

  return [...edges.values()];
}

/**
 * The concrete targets a resolved unit may depend on besides its own unit.
 * Feature selectors mean the same feature from a feature unit and any
 * feature from an app unit. Within a core module, the public API may use
 * the internal unit; both may use the modules in "uses" and the packages
 * in "packages". A package layer may use the layers in its "uses".
 */
export function allowedTargets(graph: Graph, source: ResolvedUnit): Target[] {
  const layer = packageLayer(graph, source.unitId);
  if (layer !== null) {
    const definition = graph.packages.get(layer.packageId);
    return definition === undefined ? [] : layerTargets(definition, layer);
  }
  if (source.core !== null) {
    const module = graph.coreModules.get(source.core);
    if (module === undefined) {
      return [];
    }
    const targets = coreModuleTargets(graph, module);
    if (source.unitId === "core:public-api") {
      targets.unshift(coreUnit("core:internal", module.name));
    }
    return targets;
  }

  return (graph.allow.get(source.unitId) ?? []).flatMap((selector) =>
    selectorTargets(graph, source.unitId, selector).map((target) =>
      target.kind === "unit" && target.unitId.startsWith("feature:")
        ? { ...target, feature: source.feature }
        : target,
    ),
  );
}

export function targetMatches(target: Target, unit: ResolvedUnit): boolean {
  return (
    target.kind === "unit" &&
    target.unitId === unit.unitId &&
    (target.feature === null || target.feature === unit.feature) &&
    target.core === unit.core
  );
}

export function describeTarget(target: Target): string {
  if (target.kind === "package") {
    return target.id;
  }
  return describeUnit({
    unitId: target.unitId,
    feature: target.unitId.startsWith("feature:") ? target.feature : null,
    core: target.core,
  });
}

export function describeUnit(unit: ResolvedUnit): string {
  const owner = unit.feature ?? unit.core;
  return owner === null ? unit.unitId : `${unit.unitId} (${owner})`;
}

/**
 * Maps a path relative to the graph root, with forward slashes, to its
 * unit. The placeholders {feature} and {core} match exactly one directory.
 * A direct unit matches only files directly in its directory and takes
 * precedence over a unit with the same path; otherwise the longest
 * matching path wins.
 */
export function resolve(
  graph: Graph,
  relativePath: string,
): ResolvedUnit | null {
  const segments = relativePath.split("/");
  let best: ResolvedUnit | null = null;
  let bestScore = -1;

  for (const unit of graph.units) {
    const match = matchUnit(unit, segments);
    if (match === null) {
      continue;
    }
    const score =
      unit.pathPattern.split("/").length * 2 + (unit.direct ? 1 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = {
        unitId: unit.id,
        feature: match.get(FEATURE) ?? null,
        core: match.get(CORE) ?? null,
      };
    }
  }

  return best;
}

/**
 * Maps a path relative to the repository root, with forward slashes, to
 * the package unit it belongs to: the package itself if it has no layers,
 * otherwise the layer with the longest matching path. Returns null for a
 * path outside every package and for a file of a layered package that is
 * in none of its layers.
 */
export function resolvePackageFile(
  graph: Graph,
  repositoryPath: string,
): ResolvedUnit | null {
  for (const definition of graph.packages.values()) {
    const prefix = `${definition.path}/`;
    if (!repositoryPath.startsWith(prefix)) {
      continue;
    }
    if (definition.layers.size === 0) {
      return { unitId: definition.id, feature: null, core: null };
    }

    const packagePath = repositoryPath.slice(prefix.length);
    let best: PackageLayer | null = null;
    for (const layer of definition.layers.values()) {
      if (
        packagePath.startsWith(`${layer.path}/`) &&
        (best === null || layer.path.length > best.path.length)
      ) {
        best = layer;
      }
    }
    return best === null
      ? null
      : { unitId: best.id, feature: null, core: null };
  }
  return null;
}

/**
 * The layer with the ID "<package>.<name>", or null if no package has it.
 */
export function packageLayer(graph: Graph, id: string): PackageLayer | null {
  for (const definition of graph.packages.values()) {
    if (id.startsWith(`${definition.id}.`)) {
      return definition.layers.get(id.slice(definition.id.length + 1)) ?? null;
    }
  }
  return null;
}

/**
 * Lists the feature and core module directories that exist below the
 * source root, which is the graph root on disk.
 */
export function discover(
  graph: Graph,
  sourceRoot: string,
): { features: string[]; coreModules: string[] } {
  return {
    features: directories(sourceRoot, parentOf(graph, FEATURE)),
    coreModules: directories(sourceRoot, parentOf(graph, CORE)),
  };
}

export function corePublicApiNode(module: string): string {
  return `core:${module}:public-api`;
}

export function coreInternalNode(module: string): string {
  return `core:${module}:internal`;
}

function nodeOf(target: Target): string {
  if (target.kind === "package") {
    return target.id;
  }
  if (target.core !== null) {
    return target.unitId === "core:internal"
      ? coreInternalNode(target.core)
      : corePublicApiNode(target.core);
  }
  return target.unitId;
}

function coreUnit(unitId: string, module: string): Target {
  return { kind: "unit", unitId, feature: null, core: module };
}

function coreModuleTargets(graph: Graph, module: CoreModule): Target[] {
  const targets: Target[] = [];
  for (const used of module.uses) {
    if (!graph.coreModules.has(used)) {
      throw new Error(
        `Core module "${module.name}" uses unknown core module "${used}".`,
      );
    }
    targets.push(coreUnit("core:public-api", used));
  }
  for (const id of module.packages) {
    targets.push(
      packageTarget(
        graph,
        `Core module "${module.name}"`,
        id,
        () =>
          new Error(
            `Core module "${module.name}" uses unknown package "${id}".`,
          ),
      ),
    );
  }
  return targets;
}

function layerTargets(
  definition: PackageDefinition,
  layer: PackageLayer,
): Target[] {
  return layer.uses.map((name) => ({
    kind: "package",
    id: `${definition.id}.${name}`,
  }));
}

/**
 * The target of a package selector from outside the package: an
 * unlayered package, or an exported layer of a layered package.
 */
function packageTarget(
  graph: Graph,
  owner: string,
  selector: string,
  unknown: () => Error,
): Target {
  const definition = graph.packages.get(selector);
  if (definition !== undefined) {
    if (definition.layers.size > 0) {
      const exported = [...definition.layers.values()].filter(
        (layer) => layer.exported,
      );
      throw new Error(
        `${owner} allows package "${selector}", which has layers; allow its exported layers instead: ${exported.map((layer) => `"${layer.id}"`).join(", ")}.`,
      );
    }
    return { kind: "package", id: selector };
  }

  const layer = packageLayer(graph, selector);
  if (layer === null) {
    throw unknown();
  }
  if (!layer.exported) {
    throw new Error(
      `${owner} allows layer "${selector}", which package "${layer.packageId}" does not export; only the package's own layers may use it.`,
    );
  }
  return { kind: "package", id: selector };
}

function selectorTargets(
  graph: Graph,
  from: string,
  selector: string,
): Target[] {
  const unknown = () =>
    new Error(`Unit "${from}" allows unknown selector "${selector}".`);

  if (selector.startsWith(LAYER_SELECTOR)) {
    const layer = selector.slice(LAYER_SELECTOR.length);
    const inLayer = [...graph.coreModules.values()].filter(
      (module) => module.layer === layer,
    );
    if (inLayer.length === 0) {
      throw unknown();
    }
    return inLayer
      .filter((module) => !module.restricted)
      .map((module) => coreUnit("core:public-api", module.name));
  }
  if (selector.startsWith(CORE_SELECTOR)) {
    const name = selector.slice(CORE_SELECTOR.length);
    if (!graph.coreModules.has(name)) {
      throw unknown();
    }
    return [coreUnit("core:public-api", name)];
  }
  if (selector.startsWith(PACKAGE_SELECTOR)) {
    return [packageTarget(graph, `Unit "${from}"`, selector, unknown)];
  }
  if (
    (selector.startsWith("feature:") || selector.startsWith("app:")) &&
    graph.units.some((unit) => unit.id === selector)
  ) {
    return [{ kind: "unit", unitId: selector, feature: null, core: null }];
  }
  throw unknown();
}

function matchUnit(
  unit: UnitDefinition,
  segments: readonly string[],
): Map<string, string> | null {
  const pattern = unit.pathPattern.split("/");
  const directoryDepth = segments.length - 1;
  if (
    unit.direct
      ? directoryDepth !== pattern.length
      : directoryDepth < pattern.length
  ) {
    return null;
  }

  const captured = new Map<string, string>();
  for (const [index, segment] of pattern.entries()) {
    const actual = segments[index];
    if (actual === undefined || actual === "") {
      return null;
    }
    if (segment === FEATURE || segment === CORE) {
      captured.set(segment, actual);
    } else if (segment !== actual) {
      return null;
    }
  }
  return captured;
}

/**
 * The directory that holds the directories a placeholder stands for.
 */
function parentOf(graph: Graph, placeholder: string): string | null {
  for (const unit of graph.units) {
    const segments = unit.pathPattern.split("/");
    const index = segments.indexOf(placeholder);
    if (index !== -1) {
      return segments.slice(0, index).join("/");
    }
  }
  return null;
}

function directories(sourceRoot: string, parent: string | null): string[] {
  if (parent === null) {
    return [];
  }
  try {
    return readdirSync(path.join(sourceRoot, parent), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
  } catch {
    return [];
  }
}

function parseGraph(runtime: string, data: unknown, context: string): Graph {
  const graph = object(
    data,
    context,
    ["root", "units", "packages", "core", "allow"],
    ["root", "namespace", "units", "packages", "core", "allow"],
  );

  const units = Object.entries(object(graph.units, `${context}.units`)).map(
    ([id, unit]) => parseUnit(id, unit, `${context}.units.${id}`),
  );
  const unitIds = units.map((unit) => unit.id);

  const packages = new Map<string, PackageDefinition>();
  for (const [id, entry] of Object.entries(
    object(graph.packages, `${context}.packages`),
  )) {
    const packageContext = `${context}.packages.${id}`;
    const fields = object(
      entry,
      packageContext,
      ["path"],
      ["path", "namespace", "module", "layers"],
    );
    const namespace =
      fields.namespace === undefined
        ? null
        : string(fields.namespace, `${packageContext}.namespace`);
    const module =
      fields.module === undefined
        ? null
        : string(fields.module, `${packageContext}.module`);
    if ((namespace === null) === (module === null)) {
      throw new Error(
        `Package "${id}" must have either a namespace or a module.`,
      );
    }
    if (fields.layers !== undefined && runtime !== "typescript") {
      throw new Error(
        `Package "${id}" has layers, but only packages of the typescript graph can have layers.`,
      );
    }
    packages.set(id, {
      id,
      path: string(fields.path, `${packageContext}.path`),
      namespace,
      module,
      layers: parseLayers(id, fields.layers ?? {}, `${packageContext}.layers`),
    });
  }

  const coreModules = new Map<string, CoreModule>();
  for (const [name, entry] of Object.entries(
    object(graph.core, `${context}.core`),
  )) {
    const moduleContext = `${context}.core.${name}`;
    const fields = object(
      entry,
      moduleContext,
      ["layer", "uses"],
      ["layer", "restricted", "uses", "packages"],
    );
    const restricted = fields.restricted ?? false;
    if (typeof restricted !== "boolean") {
      throw new Error(`Field "${moduleContext}.restricted" must be a boolean.`);
    }
    coreModules.set(name, {
      name,
      layer: string(fields.layer, `${moduleContext}.layer`),
      restricted,
      uses: stringList(fields.uses, `${moduleContext}.uses`),
      packages: stringList(fields.packages ?? [], `${moduleContext}.packages`),
    });
  }

  const allow = new Map<string, readonly string[]>();
  for (const [unitId, selectors] of Object.entries(
    object(graph.allow, `${context}.allow`),
  )) {
    if (!unitIds.includes(unitId)) {
      throw new Error(`Allow-list entry "${unitId}" is not a declared unit.`);
    }
    allow.set(unitId, stringList(selectors, `${context}.allow.${unitId}`));
  }

  if (new Set(unitIds).size !== unitIds.length) {
    throw new Error("Unit IDs must be unique.");
  }

  return {
    root: string(graph.root, `${context}.root`),
    namespace:
      graph.namespace === undefined
        ? null
        : string(graph.namespace, `${context}.namespace`),
    units,
    coreModules,
    packages,
    allow,
  };
}

function parseLayers(
  packageId: string,
  data: unknown,
  context: string,
): Map<string, PackageLayer> {
  const layers = new Map<string, PackageLayer>();
  for (const [name, entry] of Object.entries(object(data, context))) {
    const layerContext = `${context}.${name}`;
    const id = `${packageId}.${name}`;
    const fields = object(
      entry,
      layerContext,
      ["path", "uses"],
      ["path", "uses", "exported"],
    );
    const exported = fields.exported ?? false;
    if (typeof exported !== "boolean") {
      throw new Error(`Field "${layerContext}.exported" must be a boolean.`);
    }
    layers.set(name, {
      id,
      packageId,
      name,
      path: relativeDirectory(
        string(fields.path, `${layerContext}.path`),
        `Layer "${id}"`,
      ),
      uses: stringList(fields.uses, `${layerContext}.uses`),
      exported,
    });
  }

  for (const layer of layers.values()) {
    for (const used of layer.uses) {
      if (!layers.has(used)) {
        throw new Error(
          `Layer "${layer.id}" uses unknown layer "${used}"; a layer may use only layers of its own package.`,
        );
      }
    }
  }
  return layers;
}

function parseUnit(id: string, data: unknown, context: string): UnitDefinition {
  let unit: UnitDefinition;
  if (typeof data === "string") {
    unit = { id, pathPattern: data, direct: false };
  } else {
    const fields = object(data, context, ["path", "files"], ["path", "files"]);
    if (fields.files !== "direct") {
      throw new Error(`Field "${context}.files" must be "direct".`);
    }
    unit = {
      id,
      pathPattern: string(fields.path, `${context}.path`),
      direct: true,
    };
  }

  relativeDirectory(unit.pathPattern, `Unit "${id}"`);
  return unit;
}

function relativeDirectory(value: string, owner: string): string {
  if (value === "" || value.startsWith("/") || value.endsWith("/")) {
    throw new Error(
      `${owner} path "${value}" must be a relative path without leading or trailing slash.`,
    );
  }
  return value;
}

/**
 * Checks that the value is a JSON object with the required keys and, when
 * a list of known keys is given, no other keys.
 */
function object(
  data: unknown,
  context: string,
  required: readonly string[] = [],
  known: readonly string[] = [],
): JsonObject {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error(`Field "${context}" must be an object.`);
  }
  const value = data as JsonObject;
  const keys = Object.keys(value);

  const missing = required.filter((key) => !keys.includes(key));
  if (missing.length > 0) {
    throw new Error(`Field "${context}" is missing: ${missing.join(", ")}.`);
  }
  if (known.length > 0) {
    const unknown = keys.filter((key) => !known.includes(key));
    if (unknown.length > 0) {
      throw new Error(
        `Field "${context}" has unknown fields: ${unknown.join(", ")}.`,
      );
    }
  }
  return value;
}

function string(value: unknown, context: string): string {
  if (typeof value !== "string" || value === "") {
    throw new Error(`Field "${context}" must be a non-empty string.`);
  }
  return value;
}

function stringList(value: unknown, context: string): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`Field "${context}" must be a list.`);
  }
  return value.map((item: unknown) => string(item, `${context}[]`));
}
