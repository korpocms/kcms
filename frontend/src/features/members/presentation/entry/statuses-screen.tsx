import type { ReactElement, ReactNode } from "react";
import { useStatusesViewModel } from "../view-models/use-statuses-view-model";
import { StatusesView } from "../views/statuses-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * The group a status stands for, as a section of its permissions gets it:
 * its reference members.status:<id>, its name, and who gets the permissions in
 * addition to their others.
 */
export type StatusGroup = {
  readonly group: string;
  readonly name: string;
  readonly description: string;
};

/**
 * The administration of membership statuses. navigation is the management navigation
 * the app shows above it. With permissionsSection, the chosen status shows
 * the permissions it grants below its data.
 */
export function StatusesScreen(props: {
  navigation: ReactNode;
  permissionsSection?: (group: StatusGroup) => ReactNode;
}): ReactElement {
  const viewModel = useStatusesViewModel(useMembersFacade());
  const { detail, selectedId } = viewModel.state;
  const section = props.permissionsSection;
  return (
    <StatusesView
      {...viewModel}
      navigation={props.navigation}
      permissionsSection={(description) =>
        section !== undefined &&
        detail.kind === "existing" &&
        selectedId !== undefined
          ? section({
              group: `members.status:${selectedId}`,
              name: detail.displayName,
              description,
            })
          : null
      }
    />
  );
}
