import ts from "typescript";
import type {
  ArchitectureRule,
  Violation,
} from "../../infrastructure/architecture-rule";
import {
  declaredComponents,
  viewFiles,
} from "../../infrastructure/presentation";
import { lineOf } from "../../infrastructure/source-files";

/**
 * The binary operators that branch on a value, with their compound
 * assignments.
 */
const BRANCHING_OPERATORS: ReadonlyMap<ts.SyntaxKind, string> = new Map([
  [ts.SyntaxKind.AmpersandAmpersandToken, "&&"],
  [ts.SyntaxKind.BarBarToken, "||"],
  [ts.SyntaxKind.QuestionQuestionToken, "??"],
  [ts.SyntaxKind.AmpersandAmpersandEqualsToken, "&&="],
  [ts.SyntaxKind.BarBarEqualsToken, "||="],
  [ts.SyntaxKind.QuestionQuestionEqualsToken, "??="],
]);

/**
 * ARCH-24 for branches: a view shows each case of its state on purpose.
 * The `.tsx` files of feature views and app/presentation, without stories
 * and messages, branch only with a switch statement without a default
 * clause, and every component in them declares its return type. With the
 * return type, TypeScript reports a case that the switch misses as
 * TS2366 (the function lacks an ending return statement), so a new state
 * case is a type error in every view that shows it. Iterating with .map
 * is no branch.
 */
const rule: ArchitectureRule = {
  name: "ViewsBranchOnlyWithExhaustiveSwitch",
  matrixId: "ARCH-24",
  message: {
    rule: "The .tsx files of feature views and app/presentation, except stories and messages, use no if statement, no conditional expression (?:), and no &&, ||, or ?? (nor &&=, ||=, ??=). A switch statement has no default clause. Every component declared in them has an explicit return type.",
    why: "Views render a state chosen by the view model; each case of that state must be designed, not fall out of a condition (ADR 034). With an exhaustive switch and a declared return type, TypeScript reports every view that misses a new case (TS2366), while if, ?:, &&, and a default clause hide it and silently render nothing or the wrong case.",
    howToFix:
      'Model the cases as a union with a discriminant in the view\'s state, such as { kind: "empty" } | { kind: "loaded"; … }, switch over the discriminant with one case per member and no default, and declare the component\'s return type, such as ReactElement. Compute optional values in the view model and pass them as a case of the state.',
    bad: `export function MembersView(props: { state: MembersState }) {
  if (props.state.kind === "empty") return <TemplateCenteredContent … />;
  return props.state.members.length > 0 && <TemplateList … />;
}`,
    good: `export function MembersView(props: { state: MembersState }): ReactElement {
  switch (props.state.kind) {
    case "empty":
      return <TemplateCenteredContent … />;
    case "loaded":
      return <TemplateList … />;
  }
}`,
  },
  check(context) {
    const violations: Violation[] = [];
    for (const { file, syntax } of viewFiles(context)) {
      for (const component of declaredComponents(syntax)) {
        if (component.declaration.type === undefined) {
          violations.push({
            file,
            detail: `line ${lineOf(component.declaration)}: ${component.name} declares no return type`,
          });
        }
      }
      const visit = (node: ts.Node): void => {
        const branch = branchOf(node);
        if (branch !== null) {
          violations.push({
            file,
            detail: `line ${lineOf(node)}: branches with ${branch}`,
          });
        }
        ts.forEachChild(node, visit);
      };
      visit(syntax);
    }
    return violations;
  },
};

export default rule;

/**
 * The branch the node makes, if it is a forbidden one.
 */
function branchOf(node: ts.Node): string | null {
  if (ts.isIfStatement(node)) {
    return "an if statement";
  }
  if (ts.isConditionalExpression(node)) {
    return "a conditional expression (?:)";
  }
  if (ts.isDefaultClause(node)) {
    return "a default clause in a switch";
  }
  if (ts.isBinaryExpression(node)) {
    const operator = BRANCHING_OPERATORS.get(node.operatorToken.kind);
    return operator === undefined ? null : `the operator ${operator}`;
  }
  return null;
}
