import { type ReactElement, type ReactNode, useState } from "react";
import { useStatusesViewModel } from "../view-models/use-statuses-view-model";
import { StatusesView } from "../views/statuses-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * The group a status stands for, as an editor of permissions gets it:
 * its reference members.status:<id> and its name.
 */
export type StatusGroup = { readonly group: string; readonly name: string };

/**
 * The administration of membership statuses. navigation is the
 * management navigation the app shows above it. With permissionsEditor,
 * every status offers its permissions; the screen keeps the editor
 * rendered and passes the chosen status, or null while none is chosen.
 */
export function StatusesScreen(props: {
  navigation: ReactNode;
  permissionsEditor?: (
    target: StatusGroup | null,
    onClose: () => void,
  ) => ReactNode;
}): ReactElement {
  const viewModel = useStatusesViewModel(useMembersFacade());
  const [target, setTarget] = useState<StatusGroup | null>(null);
  const editor = props.permissionsEditor;
  const statuses =
    viewModel.state.list.kind === "loaded" ? viewModel.state.list.statuses : [];
  return (
    <>
      <StatusesView
        {...viewModel}
        navigation={props.navigation}
        permissions={
          editor === undefined
            ? { kind: "hidden" }
            : {
                kind: "offered",
                onOpen: (id) => {
                  const status = statuses.find((entry) => entry.id === id);
                  if (status !== undefined) {
                    setTarget({
                      group: `members.status:${id}`,
                      name: status.displayName,
                    });
                  }
                },
              }
        }
      />
      {editor?.(target, () => setTarget(null))}
    </>
  );
}
