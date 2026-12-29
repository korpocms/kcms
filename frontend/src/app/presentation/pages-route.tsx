import { useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";
import {
  PageEditorScreen,
  PagesScreen,
} from "../../features/website/presentation/entry/pages-screen";

function pageHref(pageId: string): string {
  return `/app/pages/${encodeURIComponent(pageId)}`;
}

/** The public pages at /app/pages (PRD 001). */
export function PagesRoute(): ReactElement {
  const navigate = useNavigate();
  return (
    <PagesScreen
      pageHref={pageHref}
      onOpen={(pageId) => {
        void navigate({ to: "/pages/$pageId", params: { pageId } });
      }}
    />
  );
}

/** The editor of a public page at /app/pages/<pageId>. */
export function PageEditorRoute(): ReactElement {
  const { pageId } = useParams({ from: "/shell/pages/$pageId" });
  const navigate = useNavigate();
  return (
    <PageEditorScreen
      pageId={pageId}
      onBack={() => {
        void navigate({ to: "/pages" });
      }}
    />
  );
}
