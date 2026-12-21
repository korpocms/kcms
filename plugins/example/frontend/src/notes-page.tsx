import type { PluginHost } from "@kcms/plugin-api";
import { AtomText } from "@kcms/ui/atoms/text/atom-text.tsx";
import { glyphs } from "@kcms/ui/icons/glyphs.ts";
import { MolNotice } from "@kcms/ui/molecules/notice/mol-notice.tsx";
import { MolTextField } from "@kcms/ui/molecules/text-field/mol-text-field.tsx";
import { OrgEmptyState } from "@kcms/ui/organisms/empty-state/org-empty-state.tsx";
import { OrgForm } from "@kcms/ui/organisms/form/org-form.tsx";
import { type ReactElement, useEffect, useMemo, useState } from "react";
import { type Note, notesApi } from "./notes-api.ts";

const WRITE = "example.notes.write";
const DRAFT_KEY = "draft";

type Notes =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "loaded"; notes: readonly Note[] };

/**
 * The notes of the example plugin, newest first, and a form to add one
 * for users who may write. An unsent draft survives a reload in the
 * plugin's session store.
 */
export function NotesPage(props: { host: PluginHost }): ReactElement {
  const api = useMemo(() => notesApi(props.host.api), [props.host.api]);
  const drafts = props.host.storage.session;
  const [notes, setNotes] = useState<Notes>({ kind: "loading" });
  const [text, setText] = useState(() => drafts.read(DRAFT_KEY) ?? "");
  const [error, setError] = useState<string | undefined>(undefined);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let current = true;
    api.list().then(
      (loaded) => {
        if (current) {
          setNotes({ kind: "loaded", notes: loaded });
        }
      },
      () => {
        if (current) {
          setNotes({ kind: "failed" });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [api]);

  const change = (value: string): void => {
    setText(value);
    drafts.write(DRAFT_KEY, value);
  };

  const submit = (): void => {
    if (text.trim() === "") {
      setError("Write a note first.");
      return;
    }
    setError(undefined);
    setSending(true);
    api.add(text).then(
      (note) => {
        setSending(false);
        change("");
        setNotes((previous) => ({
          kind: "loaded",
          notes: [note, ...(previous.kind === "loaded" ? previous.notes : [])],
        }));
      },
      () => {
        setSending(false);
        setError("The note could not be saved. Please try again.");
      },
    );
  };

  return (
    <div style={{ display: "grid", gap: "2rem", maxWidth: "40rem" }}>
      <AtomText text="Notes" font="title" element="h1" />
      {props.host.permissions.has(WRITE) && (
        <OrgForm
          title="Add a note"
          fields={
            <MolTextField
              label="Note"
              value={text}
              onChange={change}
              error={error}
            />
          }
          submitLabel="Add"
          submitState={sending ? "pending" : "enabled"}
          onSubmit={submit}
        />
      )}
      <NoteList notes={notes} />
    </div>
  );
}

function NoteList(props: { notes: Notes }): ReactElement {
  switch (props.notes.kind) {
    case "loading":
      return <AtomText text="Loading notes…" font="body" color="muted" />;
    case "failed":
      return <MolNotice text="The notes could not be loaded." tone="danger" />;
    case "loaded":
      return props.notes.notes.length === 0 ? (
        <OrgEmptyState
          glyph={glyphs.info}
          title="No notes yet"
          message="Notes you add appear here, newest first."
        />
      ) : (
        <ul aria-label="Notes" style={{ display: "grid", gap: "0.75rem" }}>
          {props.notes.notes.map((note) => (
            <li key={note.id}>
              <AtomText text={note.text} font="body" element="p" />
            </li>
          ))}
        </ul>
      );
  }
}
