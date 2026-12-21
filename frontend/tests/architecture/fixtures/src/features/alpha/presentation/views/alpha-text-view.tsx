import type { ReactElement } from "react";
import { AtomChip } from "../../../../design-system/atoms/chip/atom-chip.tsx";
import { TemplatePage } from "../../../../design-system/templates/page/template-page.tsx";
import { alphaMessages } from "../messages/alpha-messages";

export function AlphaTextView(props: { count: number }): ReactElement {
  return (
    <TemplatePage
      content={
        <>
          {/* Forbidden: text written in the view. */}
          Mitglieder
          {"Neu"}
          <AtomChip label="Mitglied" tone="neutral" />
          <AtomChip label={`${props.count} Einträge`} tone="neutral" />
          <TemplatePage content={["Gast"]} />
          {/* Allowed: messages, roles, and text without letters. */}
          <AtomChip label={alphaMessages.title} tone="danger" />
          {props.count} · {": "}
        </>
      }
    />
  );
}
