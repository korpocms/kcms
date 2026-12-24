import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { FilesFacade } from "../../domain/public-api/files-facade";

const FilesFacadeContext = createContext<FilesFacade | null>(null);

/**
 * Provides the Files facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function FilesFacadeProvider(props: {
  facade: FilesFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <FilesFacadeContext value={props.facade}>
      {props.children}
    </FilesFacadeContext>
  );
}

/**
 * The Files facade of the surrounding FilesFacadeProvider.
 */
export function useFilesFacade(): FilesFacade {
  const facade = useContext(FilesFacadeContext);
  if (facade === null) {
    throw new Error("FilesFacadeProvider is missing above this screen.");
  }
  return facade;
}
