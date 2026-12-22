import { getRouteApi, useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { FilesScreen } from "../../features/files/presentation/entry/files-screen";
import { filesHref } from "./navigation";
import { ProblemPage } from "./problem-page";

const shell = getRouteApi("/shell");

/**
 * The Dateiablage at /app/dateiablage, and a directory of it at
 * /app/dateiablage/<id>. A missing directory and one the user may not
 * read show the same "Seite nicht gefunden" (ADR 039).
 */
export function FilesRoute(): ReactElement {
  const { user } = shell.useRouteContext();
  const { directoryId } = useParams({ strict: false });
  const navigate = useNavigate();
  return (
    <FilesScreen
      directoryId={directoryId}
      canCreateRoot={user.managesFiles}
      navigation={{
        href: filesHref,
        openDirectory: (id) => {
          void navigate({
            to: "/dateiablage/$directoryId",
            params: { directoryId: id },
          });
        },
      }}
      missing={
        <ProblemPage
          problem="not-found"
          onAction={() => {
            void navigate({ to: "/" });
          }}
        />
      }
    />
  );
}
