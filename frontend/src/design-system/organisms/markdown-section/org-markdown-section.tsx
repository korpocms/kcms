import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomMarkdown } from "../../atoms/markdown/atom-markdown.tsx";
import { useSectionLevel } from "../../atoms/panel/panel-context.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { header, section } from "./org-markdown-section.css.ts";

/**
 * A titled section with a text written in Markdown, such as a member's
 * Vita, or emptyText while the text is empty. With action, a quiet
 * button at the end of the title row starts editing.
 */
export function OrgMarkdownSection(props: {
  title: string;
  markdown: string;
  emptyText: string;
  action?: { label: string; onPress: () => void };
}): ReactElement {
  const level = useSectionLevel();
  return (
    <section className={section}>
      <div className={header}>
        <AtomText
          text={props.title}
          font="label"
          element={`h${level}` as const}
        />
        {props.action !== undefined && (
          <AtomButton
            label={props.action.label}
            appearance="quiet"
            onPress={props.action.onPress}
          />
        )}
      </div>
      {props.markdown.trim() === "" ? (
        <AtomText text={props.emptyText} font="body" color="muted" />
      ) : (
        <AtomMarkdown markdown={props.markdown} />
      )}
    </section>
  );
}
