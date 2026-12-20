import ts from "typescript";
import { resolve } from "../../infrastructure/allow-list";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import { lineOf, sourceFiles } from "../../infrastructure/source-files";

const MODEL_UNITS = new Map([
  ["feature:domain.model", "internal model"],
  ["feature:domain.public-api", "external model"],
]);

/**
 * Generic types that hold mutable data, with their read-only replacement.
 */
const MUTABLE_TYPES = new Map([
  ["Array", "ReadonlyArray<T> or readonly T[]"],
  ["Map", "ReadonlyMap<K, V>"],
  ["Set", "ReadonlySet<T>"],
  ["WeakMap", "ReadonlyMap<K, V>"],
  ["WeakSet", "ReadonlySet<T>"],
  ["Record", "Readonly<Record<K, V>>"],
]);

/**
 * ARCH-08: the internal model in a feature's domain/model and the external
 * model in its domain/public-api are immutable. In TypeScript a model is a
 * type alias, interface, or class; the facade, whose name ends in
 * "Facade", enums, and classes that extend Error are exempt. Only exported
 * declarations are models.
 */
const rule: ArchitectureRule = {
  name: "DomainModelsAreReadonly",
  matrixId: "ARCH-08",
  message: {
    rule: "Every exported type, interface, and class in a feature's domain/model (internal model) and every one except the facade in its domain/public-api (external model) is read-only: all properties readonly, arrays and tuples readonly, maps and sets ReadonlyMap and ReadonlySet, records Readonly<Record<K, V>>, and no setters. Enums and classes that extend Error are exempt.",
    why: "Models are values that cross layers and, for the external model, the feature seam. If one could change after it was created, a caller could alter what the facade or the domain logic relies on, and state would change in places nobody sees. Read-only models make every change an explicit new value, which also lets React detect changes by reference.",
    howToFix:
      'Mark every property "readonly" and use readonly T[], ReadonlyArray<T>, ReadonlyMap<K, V>, ReadonlySet<T>, or Readonly<Record<K, V>> for collections. To change a model, create a new value, for example { ...member, name }. If the declaration holds behavior or mutable state, it is not a model: move it to domain/internal.',
    bad: `// features/members/domain/model/member.ts
export type Member = {
  name: string;
  roles: string[];
};`,
    good: `// features/members/domain/model/member.ts
export type Member = {
  readonly name: string;
  readonly roles: readonly string[];
};

const renamed: Member = { ...member, name: "Jana" };`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax } of sourceFiles(context)) {
      const unit = resolve(context.graph, file);
      const model = unit === null ? undefined : MODEL_UNITS.get(unit.unitId);
      if (model === undefined) {
        continue;
      }
      const exported = exportedNames(syntax);
      for (const statement of syntax.statements) {
        if (!isModel(statement, exported)) {
          continue;
        }
        for (const problem of mutableParts(statement)) {
          violations.push({
            file,
            detail: `line ${lineOf(problem.node)}: ${problem.path} ${problem.reason} (${model} of feature ${unit?.feature ?? ""})`,
          });
        }
      }
    }
    return violations;
  },
};

export default rule;

type Problem = {
  readonly node: ts.Node;
  readonly path: string;
  readonly reason: string;
};

type ModelDeclaration = (
  | ts.TypeAliasDeclaration
  | ts.InterfaceDeclaration
  | ts.ClassDeclaration
) & { readonly name: ts.Identifier };

/**
 * The names a file exports through export lists such as `export { Member }`.
 */
function exportedNames(syntax: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  for (const statement of syntax.statements) {
    if (
      ts.isExportDeclaration(statement) &&
      statement.moduleSpecifier === undefined &&
      statement.exportClause !== undefined &&
      ts.isNamedExports(statement.exportClause)
    ) {
      for (const element of statement.exportClause.elements) {
        names.add((element.propertyName ?? element.name).getText());
      }
    }
  }
  return names;
}

/**
 * Whether the statement declares a model: an exported type, interface, or
 * class that is neither a facade nor an exception.
 */
function isModel(
  statement: ts.Statement,
  exported: ReadonlySet<string>,
): statement is ModelDeclaration {
  if (
    !(
      ts.isTypeAliasDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement) ||
      ts.isClassDeclaration(statement)
    ) ||
    statement.name === undefined ||
    !(
      hasModifier(statement, ts.SyntaxKind.ExportKeyword) ||
      exported.has(statement.name.text)
    )
  ) {
    return false;
  }
  if (statement.name.text.endsWith("Facade")) {
    return false;
  }
  if (ts.isClassDeclaration(statement) && extendsError(statement)) {
    return false;
  }
  return true;
}

function mutableParts(declaration: ModelDeclaration): Problem[] {
  const name = declaration.name.text;
  if (ts.isTypeAliasDeclaration(declaration)) {
    return typeProblems(declaration.type, name);
  }
  if (ts.isInterfaceDeclaration(declaration)) {
    return declaration.members.flatMap((member) =>
      memberProblems(member, name, false),
    );
  }
  return declaration.members.flatMap((member) =>
    classMemberProblems(member, name),
  );
}

/**
 * The mutable parts of a type. References to other named types are not
 * followed: each model is checked where it is declared.
 */
function typeProblems(
  type: ts.TypeNode,
  path: string,
  readonlyMembers = false,
): Problem[] {
  if (ts.isTypeLiteralNode(type)) {
    return type.members.flatMap((member) =>
      memberProblems(member, path, readonlyMembers),
    );
  }
  if (ts.isArrayTypeNode(type)) {
    return [
      { node: type, path, reason: "is a mutable array; use readonly T[]" },
      ...typeProblems(type.elementType, `${path}[]`),
    ];
  }
  if (ts.isTupleTypeNode(type)) {
    return [
      { node: type, path, reason: "is a mutable tuple; use readonly [A, B]" },
      ...tupleElementProblems(type, path),
    ];
  }
  if (
    ts.isTypeOperatorNode(type) &&
    type.operator === ts.SyntaxKind.ReadonlyKeyword
  ) {
    const inner = type.type;
    if (ts.isArrayTypeNode(inner)) {
      return typeProblems(inner.elementType, `${path}[]`);
    }
    if (ts.isTupleTypeNode(inner)) {
      return tupleElementProblems(inner, path);
    }
    return typeProblems(inner, path);
  }
  if (ts.isMappedTypeNode(type)) {
    const problems: Problem[] =
      type.readonlyToken === undefined ||
      type.readonlyToken.kind === ts.SyntaxKind.MinusToken
        ? [
            {
              node: type,
              path,
              reason:
                "is a mapped type without readonly; use { readonly [K in Keys]: V }",
            },
          ]
        : [];
    return type.type === undefined
      ? problems
      : [...problems, ...typeProblems(type.type, `${path}[key]`)];
  }
  if (ts.isTypeReferenceNode(type)) {
    return referenceProblems(type, path);
  }
  if (ts.isUnionTypeNode(type) || ts.isIntersectionTypeNode(type)) {
    return type.types.flatMap((member) =>
      typeProblems(member, path, readonlyMembers),
    );
  }
  if (ts.isParenthesizedTypeNode(type)) {
    return typeProblems(type.type, path, readonlyMembers);
  }
  return [];
}

function referenceProblems(
  type: ts.TypeReferenceNode,
  path: string,
): Problem[] {
  const name = ts.isIdentifier(type.typeName) ? type.typeName.text : null;
  const typeArguments = type.typeArguments ?? [];
  if (name === "Readonly") {
    return typeArguments.flatMap((argument) =>
      ts.isTypeReferenceNode(argument) &&
      ts.isIdentifier(argument.typeName) &&
      argument.typeName.text === "Record"
        ? (argument.typeArguments ?? []).flatMap((inner) =>
            typeProblems(inner, `${path}[key]`),
          )
        : typeProblems(argument, path, true),
    );
  }
  const replacement = name === null ? undefined : MUTABLE_TYPES.get(name);
  const problems: Problem[] =
    replacement === undefined
      ? []
      : [
          {
            node: type,
            path,
            reason: `is a mutable ${name}; use ${replacement}`,
          },
        ];
  return [
    ...problems,
    ...typeArguments.flatMap((argument) => typeProblems(argument, path)),
  ];
}

function tupleElementProblems(type: ts.TupleTypeNode, path: string): Problem[] {
  return type.elements.flatMap((element, index) =>
    typeProblems(
      ts.isNamedTupleMember(element) ? element.type : element,
      `${path}[${index}]`,
    ),
  );
}

/**
 * Problems of a member of a type literal or interface. Members inside
 * Readonly<…> are read-only without the modifier. Methods are allowed: a
 * model may offer functions that return new values.
 */
function memberProblems(
  member: ts.TypeElement,
  path: string,
  readonlyMembers: boolean,
): Problem[] {
  if (
    ts.isPropertySignature(member) ||
    ts.isIndexSignatureDeclaration(member)
  ) {
    const memberPath = ts.isPropertySignature(member)
      ? `${path}.${member.name.getText()}`
      : `${path}[key]`;
    const problems: Problem[] =
      readonlyMembers || hasModifier(member, ts.SyntaxKind.ReadonlyKeyword)
        ? []
        : [{ node: member, path: memberPath, reason: "is not readonly" }];
    return member.type === undefined
      ? problems
      : [...problems, ...typeProblems(member.type, memberPath)];
  }
  if (ts.isSetAccessorDeclaration(member)) {
    return [
      {
        node: member,
        path: `${path}.${member.name.getText()}`,
        reason: "is a setter",
      },
    ];
  }
  return [];
}

/**
 * Problems of a class member. Constructor parameter properties count as
 * properties.
 */
function classMemberProblems(member: ts.ClassElement, path: string): Problem[] {
  if (ts.isPropertyDeclaration(member)) {
    return propertyProblems(member, `${path}.${member.name.getText()}`);
  }
  if (ts.isSetAccessorDeclaration(member)) {
    return [
      {
        node: member,
        path: `${path}.${member.name.getText()}`,
        reason: "is a setter",
      },
    ];
  }
  if (ts.isConstructorDeclaration(member)) {
    return member.parameters
      .filter((parameter) =>
        ts.isParameterPropertyDeclaration(parameter, member),
      )
      .flatMap((parameter) =>
        propertyProblems(parameter, `${path}.${parameter.name.getText()}`),
      );
  }
  return [];
}

function propertyProblems(
  property: ts.PropertyDeclaration | ts.ParameterDeclaration,
  path: string,
): Problem[] {
  const problems: Problem[] = hasModifier(
    property,
    ts.SyntaxKind.ReadonlyKeyword,
  )
    ? []
    : [{ node: property, path, reason: "is not readonly" }];
  return property.type === undefined
    ? problems
    : [...problems, ...typeProblems(property.type, path)];
}

function extendsError(declaration: ts.ClassDeclaration): boolean {
  return (declaration.heritageClauses ?? []).some(
    (clause) =>
      clause.token === ts.SyntaxKind.ExtendsKeyword &&
      clause.types.some((type) => /Error$/.test(type.expression.getText())),
  );
}

function hasModifier(node: ts.Node, kind: ts.SyntaxKind): boolean {
  return (
    (ts.canHaveModifiers(node) ? ts.getModifiers(node) : undefined)?.some(
      (modifier) => modifier.kind === kind,
    ) ?? false
  );
}
