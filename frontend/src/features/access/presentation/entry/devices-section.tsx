import type { ReactElement } from "react";
import { useDevicesViewModel } from "../view-models/use-devices-view-model";
import { DevicesView } from "../views/devices-view";
import { useAccessFacade } from "./access-facade-context";

/**
 * The caller's devices that sync the calendar and, for those who may, the
 * contacts (ADR 046) or open the Dateiablage (ADR 052), as a section of the
 * host's screen. Needs only a login; the host says what the caller may.
 */
export function DevicesSection(props: {
  syncsContacts: boolean;
  mountsFiles: boolean;
}): ReactElement {
  const viewModel = useDevicesViewModel(useAccessFacade());
  return (
    <DevicesView
      {...viewModel}
      syncsContacts={props.syncsContacts}
      mountsFiles={props.mountsFiles}
    />
  );
}
