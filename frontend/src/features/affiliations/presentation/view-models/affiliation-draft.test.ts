import { describe, expect, it } from "vitest";
import {
  type AffiliationDraft,
  checkDraft,
  draftOf,
  endState,
  hasRoomForStep,
  NEW_AFFILIATION,
  stepRow,
  withNewStep,
  withoutStep,
  withStep,
} from "./affiliation-draft";

/** A draft of an organization with the Stationen filled in. */
function typed(
  ...steps: readonly { semester?: string; title?: string; note?: string }[]
): AffiliationDraft {
  const empty = { ...NEW_AFFILIATION, organizationId: "o-1", steps: [] };
  return steps.reduce<AffiliationDraft>((draft, step) => {
    const added = withNewStep(draft);
    const key = added.steps.at(-1)?.key ?? "";
    return withStep(added, key, {
      ...step,
      isNoteShown: step.note !== undefined,
    });
  }, empty);
}

const rows = (draft: AffiliationDraft) =>
  draft.steps.map((step, index) => stepRow(step, index + 1));

/** The rows after a refused save. */
function refusedRows(draft: AffiliationDraft) {
  const checked = checkDraft(draft);
  if (checked.kind === "valid") {
    throw new Error("The draft is valid.");
  }
  return rows(checked.draft);
}

describe("the rows", () => {
  it("begin with an empty one", () => {
    expect(rows(NEW_AFFILIATION)).toEqual([
      {
        key: "step-1",
        name: { kind: "untitled", position: 1 },
        semesterId: "",
        semesterProblem: "none",
        title: "",
        titleProblem: "none",
        note: { kind: "hidden" },
      },
    ]);
  });

  it("keep their key and content when one in the middle is removed", () => {
    const draft = typed(
      { semester: "2014W", title: "Rezeption" },
      { semester: "2016S", title: "Burschung" },
      { semester: "2016W", title: "Consenior", note: "Im Jubiläumssemester" },
    );
    const [first, second, third] = draft.steps;
    const removed = withoutStep(draft, second?.key ?? "");
    expect(removed.steps).toEqual([first, third]);
    const keys = withNewStep(removed).steps.map(({ key }) => key);
    expect(new Set(keys).size).toBe(3);
    expect(keys).not.toContain(second?.key);
  });

  it("are called by their title, or their position without one", () => {
    expect(
      rows(typed({ title: " Rezeption " }, { semester: "2014W" })).map(
        ({ name }) => name,
      ),
    ).toEqual([
      { kind: "titled", title: "Rezeption" },
      { kind: "untitled", position: 2 },
    ]);
  });

  it("are at most fifty", () => {
    expect(hasRoomForStep(typed(...Array(49).fill({})))).toBe(true);
    expect(hasRoomForStep(typed(...Array(50).fill({})))).toBe(false);
  });
});

describe("checking a draft", () => {
  it("drops empty rows and trims the others", () => {
    expect(
      checkDraft(
        typed(
          {},
          { semester: "2016W", title: " Consenior ", note: " Im Jubiläum " },
          { title: " ", note: " " },
          { semester: "2014W", title: "Rezeption", note: " " },
        ),
      ),
    ).toEqual({
      kind: "valid",
      input: {
        organizationId: "o-1",
        endedIn: null,
        steps: [
          { semester: "2016W", title: "Consenior", note: "Im Jubiläum" },
          { semester: "2014W", title: "Rezeption", note: null },
        ],
      },
    });
  });

  it("needs an organization, and no Station", () => {
    expect(checkDraft(typed()).kind).toBe("valid");
    expect(checkDraft(NEW_AFFILIATION)).toEqual({
      kind: "invalid",
      draft: { ...NEW_AFFILIATION, isChecked: true },
    });
  });

  it("shows what a half-filled row misses", () => {
    const [blank, untitled, undated, noted] = refusedRows(
      typed({}, { semester: "2014W" }, { title: "Senior" }, { note: "x" }),
    );
    expect(blank).toMatchObject({
      semesterProblem: "none",
      titleProblem: "none",
    });
    expect(untitled).toMatchObject({
      semesterProblem: "none",
      titleProblem: "missing",
    });
    expect(undated).toMatchObject({
      semesterProblem: "missing",
      titleProblem: "none",
    });
    expect(noted).toMatchObject({
      semesterProblem: "missing",
      titleProblem: "missing",
    });
  });

  it("counts characters as the server does", () => {
    const longest = {
      semester: "2014W",
      title: "🎓".repeat(100),
      note: "ä".repeat(500),
    };
    expect(checkDraft(typed(longest)).kind).toBe("valid");
    expect(
      refusedRows(
        typed(
          { ...longest, title: "a".repeat(101) },
          { ...longest, note: "a".repeat(501) },
        ),
      ),
    ).toMatchObject([
      { titleProblem: "too-long", note: { problem: "none" } },
      { titleProblem: "none", note: { problem: "too-long" } },
    ]);
  });

  it("no longer complains once a row is complete, nor about a new one", () => {
    const checked = checkDraft(typed({ semester: "2014W" }));
    if (checked.kind === "valid") {
      throw new Error("The draft is valid.");
    }
    const [step] = checked.draft.steps;
    const filled = withNewStep(
      withStep(checked.draft, step?.key ?? "", { title: "Rezeption" }),
    );
    const added = withStep(filled, filled.steps[1]?.key ?? "", {
      semester: "2016S",
    });
    expect(rows(added).map(({ titleProblem }) => titleProblem)).toEqual([
      "none",
      "none",
    ]);
  });
});

describe("a saved membership", () => {
  const saved = {
    id: "a-1",
    organization: { id: "o-1", name: "AV Alania Bonn", colours: null },
    endedIn: "2016W",
    steps: [
      { semester: "2014W", title: "Rezeption", note: null },
      { semester: "2016W", title: "Consenior", note: "Im Jubiläum" },
    ],
  };

  it("is saved as it was when nothing changes", () => {
    const { organization, endedIn, steps } = saved;
    expect(checkDraft(draftOf(saved))).toEqual({
      kind: "valid",
      input: { organizationId: organization.id, endedIn, steps },
    });
    expect(checkDraft(draftOf({ ...saved, endedIn: null }))).toMatchObject({
      input: { endedIn: null },
    });
  });

  it("shows the notes it has, and nothing wrong", () => {
    expect(rows(draftOf(saved))).toMatchObject([
      { semesterProblem: "none", note: { kind: "hidden" } },
      { note: { kind: "shown", text: "Im Jubiläum" } },
    ]);
  });

  it("gives a new row a key of its own", () => {
    const keys = withNewStep(draftOf(saved)).steps.map(({ key }) => key);
    expect(new Set(keys).size).toBe(3);
  });
});

describe("the end", () => {
  const steps = typed({ semester: "2016S", title: "Burschung" });

  /** The end of the draft after a try to save it. */
  function checkedEnd(draft: AffiliationDraft) {
    const checked = checkDraft(draft);
    return checked.kind === "valid"
      ? checked.input.endedIn
      : endState(checked.draft, false);
  }

  it("needs a semester, and says so only once it was tried", () => {
    const draft = { ...steps, isEnded: true };
    const ended = { kind: "ended", semesterId: "" };
    expect(endState(draft, false)).toEqual({ ...ended, problem: "none" });
    expect(checkedEnd(draft)).toEqual({ ...ended, problem: "missing" });
  });

  it("does not lie before a Station", () => {
    expect(
      checkedEnd({ ...steps, isEnded: true, endedIn: "2015W" }),
    ).toMatchObject({ problem: "before-step" });
    expect(checkedEnd({ ...steps, isEnded: true, endedIn: "2016S" })).toBe(
      "2016S",
    );
  });

  it("does not count while the membership lasts", () => {
    const draft = { ...steps, isEnded: false, endedIn: "2015W" };
    expect(checkedEnd(draft)).toBeNull();
    expect(endState(draft, false)).toEqual({ kind: "lasting" });
  });

  it("shows what the server refused", () => {
    expect(
      endState({ ...steps, isEnded: true, endedIn: "2016S" }, true),
    ).toMatchObject({ problem: "before-step" });
  });
});
