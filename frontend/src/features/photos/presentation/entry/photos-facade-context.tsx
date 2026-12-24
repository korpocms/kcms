import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";
import type { PhotosFacade } from "../../domain/public-api/photos-facade";

const PhotosFacadeContext = createContext<PhotosFacade | null>(null);

/**
 * Provides the Photos facade that app/composition created to the
 * feature's screens (ADR 026).
 */
export function PhotosFacadeProvider(props: {
  facade: PhotosFacade;
  children: ReactNode;
}): ReactElement {
  return (
    <PhotosFacadeContext value={props.facade}>
      {props.children}
    </PhotosFacadeContext>
  );
}

/**
 * The Photos facade of the surrounding
 * PhotosFacadeProvider.
 */
export function usePhotosFacade(): PhotosFacade {
  const facade = useContext(PhotosFacadeContext);
  if (facade === null) {
    throw new Error("PhotosFacadeProvider is missing above this screen.");
  }
  return facade;
}
