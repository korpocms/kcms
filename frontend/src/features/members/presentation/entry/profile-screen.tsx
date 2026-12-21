import type { ReactElement, ReactNode } from "react";
import { useProfileViewModel } from "../view-models/use-profile-view-model";
import { type PageMode, ProfileView } from "../views/profile-view";
import { useMembersFacade } from "./members-facade-context";

/**
 * What a feature's profile section gets from the page: the member and
 * whether the page shows edit buttons (ADR 036).
 */
export type ProfileSectionContext = {
  readonly memberId: string;
  readonly pageMode: PageMode;
};

/**
 * A member's profile page, or with an undefined memberId the caller's
 * own. sections renders the sections of the features in the order app
 * chose; pageMode comes from the address and onPageModeChange changes it.
 */
export function ProfileScreen(props: {
  memberId: string | undefined;
  pageMode: PageMode;
  onPageModeChange: (mode: PageMode) => void;
  sections: (context: ProfileSectionContext) => ReactNode;
}): ReactElement {
  const viewModel = useProfileViewModel(
    useMembersFacade(),
    props.memberId,
    props.pageMode,
  );
  const memberId = viewModel.memberId;
  const editing =
    viewModel.state.kind === "loaded" && viewModel.state.action.kind === "done";
  return (
    <ProfileView
      state={viewModel.state}
      sections={
        memberId === undefined
          ? null
          : props.sections({
              memberId,
              pageMode: editing ? "editing" : "viewing",
            })
      }
      onEdit={() => props.onPageModeChange("editing")}
      onDone={() => props.onPageModeChange("viewing")}
    />
  );
}
