import type { ArchitectureRule } from "../../infrastructure/architecture-rule";
import { suffixedTypeViolations } from "../../infrastructure/design-system";

/**
 * ARCH-22: the status a component shows is a type in a state/ folder next
 * to the component, and that folder holds nothing else.
 */
const rule: ArchitectureRule = {
  name: "StatesLiveInStateFolder",
  matrixId: "ARCH-22",
  message: {
    rule: "Every type named *State in frontend/src/design-system lives in a state/ folder directly inside a component folder, such as molecules/upload/state/. Every file in a state/ folder exports only types named *State.",
    why: "The state type is what a view must supply to show a component's status, so it is part of the public contract. Keeping it in one known place per component makes the contract easy to find, and keeps values and helpers out of it.",
    howToFix:
      "Move the state type to <layer>/<component>/state/<name>-state.ts. Move anything else out of the state/ folder, for example an initial value to the view that creates it.",
    bad: `// design-system/molecules/upload/mol-upload.tsx
export type UploadState = { kind: "idle" } | { kind: "uploading"; percent: number };`,
    good: `// design-system/molecules/upload/state/upload-state.ts
export type UploadState = { kind: "idle" } | { kind: "uploading"; percent: number };`,
  },
  check(context) {
    return suffixedTypeViolations(context, "state", "State");
  },
};

export default rule;
