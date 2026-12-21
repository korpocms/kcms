import type { ReactElement, ReactNode } from "react";
import { usePositionsViewModel } from "../view-models/use-positions-view-model";
import { PositionsView } from "../views/positions-view";
import { useSemestersFacade } from "./semesters-facade-context";

/**
 * The group a position stands for, as a section of its permissions gets
 * it: its reference semesters.position:<id>, its name, and who gets the
 * permissions in addition to their others.
 */
export type PositionGroup = {
  readonly group: string;
  readonly name: string;
  readonly description: string;
};

/**
 * The administration of positions. navigation is the management
 * navigation the app shows above it. With permissionsSection, the chosen
 * position shows the permissions it grants below its data.
 */
export function PositionsScreen(props: {
  navigation: ReactNode;
  permissionsSection?: (group: PositionGroup) => ReactNode;
}): ReactElement {
  const viewModel = usePositionsViewModel(useSemestersFacade());
  const { detail, selectedId } = viewModel.state;
  const section = props.permissionsSection;
  return (
    <PositionsView
      {...viewModel}
      navigation={props.navigation}
      permissionsSection={(description) =>
        section !== undefined &&
        detail.kind === "existing" &&
        selectedId !== undefined
          ? section({
              group: `semesters.position:${selectedId}`,
              name: detail.displayName,
              description,
            })
          : null
      }
    />
  );
}
