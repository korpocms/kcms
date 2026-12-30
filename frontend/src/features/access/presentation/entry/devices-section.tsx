import type { ReactElement } from "react";
import { useDevicesViewModel } from "../view-models/use-devices-view-model";
import { DevicesView } from "../views/devices-view";
import { useAccessFacade } from "./access-facade-context";

/**
 * The caller's devices that sync the calendar and, for those who may, the
 * contacts, as a section of the host's screen (ADR 046). Needs only a
 * login; the host says whether the caller may sync contacts.
 */
export function DevicesSection(props: {
  syncsContacts: boolean;
}): ReactElement {
  const viewModel = useDevicesViewModel(useAccessFacade());
  return <DevicesView {...viewModel} syncsContacts={props.syncsContacts} />;
}
