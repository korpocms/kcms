import { type ReactElement, type ReactNode, useState } from "react";
import { usePositionsViewModel } from "../view-models/use-positions-view-model";
import { PositionsView } from "../views/positions-view";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * The group a position stands for, as an editor of permissions gets it:
 * its reference semesters.position:<id> and its name.
 */
export type PositionGroup = { readonly group: string; readonly name: string };

/**
 * The administration of positions. navigation is the management
 * navigation the app shows above it. With permissionsEditor, every
 * position offers its permissions; the screen keeps the editor rendered
 * and passes the chosen position, or null while none is chosen.
 */
export function PositionsScreen(props: {
  navigation: ReactNode;
  permissionsEditor?: (
    target: PositionGroup | null,
    onClose: () => void,
  ) => ReactNode;
}): ReactElement {
  const viewModel = usePositionsViewModel(useSemestersFacade());
  const [target, setTarget] = useState<PositionGroup | null>(null);
  const editor = props.permissionsEditor;
  const positions =
    viewModel.state.list.kind === "loaded"
      ? viewModel.state.list.positions
      : [];
  return (
    <>
      <PositionsView
        {...viewModel}
        navigation={props.navigation}
        permissions={
          editor === undefined
            ? { kind: "hidden" }
            : {
                kind: "offered",
                onOpen: (id) => {
                  const position = positions.find((entry) => entry.id === id);
                  if (position !== undefined) {
                    setTarget({
                      group: `semesters.position:${id}`,
                      name: position.displayName,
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
