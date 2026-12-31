import { type ComponentProps, type ReactElement, useState } from "react";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type DateEditorState,
  DateEditorView,
  type DateForm,
  type HostChoices,
} from "./date-editor-view";

const empty: DateForm = {
  name: "",
  hostId: "",
  date: "",
  time: "",
  location: "",
  dressCode: "",
  isCancelled: false,
  nameProblem: "none",
  hostProblem: "none",
  dateProblem: "none",
  timeProblem: "none",
};

const filled: DateForm = {
  ...empty,
  name: "125. Stiftungsfest",
  hostId: "o-2",
  date: "2027-05-15",
  time: "19:00",
  location: "Festsaal am Rheinufer",
  dressCode: "Vollwichs",
};

const choices: HostChoices = {
  kind: "loaded",
  hosts: [
    { id: "o-1", name: "KStV Askania-Burgundia Bonn" },
    { id: "o-2", name: "KStV Rheno-Palatia Köln" },
    { id: "o-3", name: "KStV Zollern Tübingen" },
  ],
};

const editing = (
  kind: "create" | "edit",
  form: DateForm,
  changed: Partial<DateEditorState> = {},
  hosts: HostChoices = choices,
): DateEditorState => ({
  dialog: { kind, form, choices: hosts },
  notice: "none",
  saved: { kind: "none" },
  busy: "enabled",
  ...changed,
});

/** Holds the form like the view model does. */
function Stateful(props: ComponentProps<typeof DateEditorView>): ReactElement {
  const [state, setState] = useState(props.state);
  return (
    <DateEditorView
      {...props}
      state={state}
      onFormChange={(form) => {
        setState((last) =>
          last.dialog.kind === "create" || last.dialog.kind === "edit"
            ? { ...last, dialog: { ...last.dialog, form } }
            : last,
        );
        props.onFormChange(form);
      }}
    />
  );
}

// Every story renders once per theme; the panel opened last has the focus.
const last = <Found,>(found: readonly Found[]): Found =>
  found.slice(-1)[0] as Found;

const meta = preview.meta({
  title: "Features/Chargieren/DateEditor",
  component: DateEditorView,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  render: (args) => <Stateful {...args} />,
  args: {
    state: editing("create", empty),
    onFormChange: fn(),
    onSubmit: fn(),
    onClose: fn(),
  },
});

/** Name, host, and time are typed; a new date cannot be called off. */
export const Create = meta.story({
  play: async ({ args }) => {
    await userEvent.type(
      last(screen.getAllByRole("textbox", { name: "Name" })),
      "Kommers",
    );
    const host = last(
      screen.getAllByRole("combobox", { name: "Gastgeber (optional)" }),
    );
    await userEvent.type(host, "askania");
    await userEvent.click(
      await screen.findByRole("option", {
        name: "KStV Askania-Burgundia Bonn",
      }),
    );
    await userEvent.type(
      last(screen.getAllByRole("textbox", { name: "Beginn (optional)" })),
      "19:30",
    );
    await expect(args.onFormChange).toHaveBeenLastCalledWith({
      ...empty,
      name: "Kommers",
      hostId: "o-1",
      time: "19:30",
    });
    await expect(
      screen.queryAllByRole("checkbox", { name: "Termin abgesagt" }),
    ).toHaveLength(0);
    await userEvent.click(
      last(screen.getAllByRole("button", { name: "Erstellen" })),
    );
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
  },
});

/** The host is taken back by emptying the field. */
export const Edit = meta.story({
  args: { state: editing("edit", filled) },
  play: async ({ args }) => {
    await userEvent.click(
      last(screen.getAllByRole("checkbox", { name: "Termin abgesagt" })),
    );
    await expect(args.onFormChange).toHaveBeenLastCalledWith({
      ...filled,
      isCancelled: true,
    });
    const host = last(
      screen.getAllByRole("combobox", { name: "Gastgeber (optional)" }),
    );
    await expect(host).toHaveValue("KStV Rheno-Palatia Köln");
    await userEvent.clear(host);
    await expect(args.onFormChange).toHaveBeenLastCalledWith({
      ...filled,
      isCancelled: true,
      hostId: "",
    });
    host.blur();
    await waitFor(() =>
      expect(screen.queryAllByRole("option")).toHaveLength(0),
    );
    await expect(host).toHaveValue("");
  },
});

export const WithProblems = meta.story({
  args: {
    state: editing("create", {
      ...empty,
      time: "abends",
      nameProblem: "invalid",
      dateProblem: "invalid",
      timeProblem: "invalid",
    }),
  },
  play: async () => {
    for (const text of [
      "Bitte gib einen Namen an.",
      "Bitte gib ein vollständiges Datum an.",
      "Bitte gib eine Uhrzeit wie 19:30 an.",
    ]) {
      await expect(last(screen.getAllByText(text))).toBeVisible();
    }
  },
});

/** While the hosts load, the present one stays. */
export const HostsLoading = meta.story({
  args: {
    state: editing(
      "edit",
      filled,
      {},
      {
        kind: "loading",
        hosts: [{ id: "o-2", name: "KStV Rheno-Palatia Köln" }],
      },
    ),
  },
  play: async () => {
    await expect(
      last(screen.getAllByRole("combobox", { name: "Gastgeber (optional)" })),
    ).toHaveValue("KStV Rheno-Palatia Köln");
  },
});

export const HostsFailed = meta.story({
  args: {
    state: editing("create", empty, {}, { kind: "failed", hosts: [] }),
  },
  play: async () => {
    await expect(
      last(
        screen.getAllByText("Die Korporationen konnten nicht geladen werden."),
      ),
    ).toBeVisible();
  },
});

export const SaveFailed = meta.story({
  args: { state: editing("edit", filled, { notice: "failed" }) },
  play: async () => {
    await expect(last(screen.getAllByRole("alert"))).toHaveTextContent(
      "Das hat gerade nicht geklappt. Bitte versuche es erneut.",
    );
  },
});

export const Saving = meta.story({
  args: { state: editing("edit", filled, { busy: "pending" }) },
  play: async ({ args }) => {
    await userEvent.click(
      last(screen.getAllByRole("button", { name: /Speichern/ })),
    );
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
});
