import type { ReactElement } from "react";
import { useDevicesViewModel } from "../view-models/use-devices-view-model";
import { DevicesView } from "../views/devices-view";
import { useAccessFacade } from "./access-facade-context";

/**
 * The caller's devices that sync contacts, as a section of the host's
 * screen (ADR 046). The API needs only a login; the host shows the section
 * to those who may sync contacts.
 */
export function DevicesSection(): ReactElement {
  const viewModel = useDevicesViewModel(useAccessFacade());
  return <DevicesView {...viewModel} />;
}
