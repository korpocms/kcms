import {
  type ReactElement,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomModal } from "../../atoms/modal/atom-modal.tsx";
import {
  columns,
  detail,
  master,
  masterToolbar,
  page,
  stickyDetail,
} from "./template-master-detail.css.ts";

/**
 * A page that lists entries next to the details of the chosen one, with
 * a navigation, such as a page header, above both. On narrow screens the
 * details follow the list. With masterToolbar, such as a search above
 * a list that grows without end, the toolbar stays at the top of the
 * screen while the list scrolls, and beside the list so do the details.
 * With narrowPanel, the details open in a side panel instead of following
 * the list on narrow screens, which an endless list needs: it never ends,
 * so nothing below it can be reached. The panel shows while isOpen and
 * calls onClose when it is closed. overlays, such as dialogs and toasts,
 * stay rendered whether or not the panel shows.
 */
export function TemplateMasterDetail(props: {
  navigation: ReactNode;
  master: ReactNode;
  detail: ReactNode;
  masterToolbar?: ReactNode;
  overlays?: ReactNode;
  narrowPanel?: {
    isOpen: boolean;
    title: string;
    closeLabel: string;
    onClose: () => void;
  };
}): ReactElement {
  const hasToolbar = props.masterToolbar !== undefined;
  const masterRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const isWrapped = useIsWrapped(masterRef, detailRef);
  const panel = isWrapped ? props.narrowPanel : undefined;
  return (
    <div className={page}>
      {props.navigation}
      <div className={columns}>
        <div ref={masterRef} className={master}>
          {hasToolbar && (
            <div className={masterToolbar}>{props.masterToolbar}</div>
          )}
          {props.master}
        </div>
        {/* Stays in the layout while the panel shows the details, so the
            columns keep telling whether they wrap. */}
        <div
          ref={detailRef}
          className={`${detail} ${hasToolbar ? stickyDetail : ""}`}
        >
          {panel === undefined && props.detail}
        </div>
      </div>
      {panel !== undefined && (
        <AtomModal
          isOpen={panel.isOpen}
          title={panel.title}
          presentation="side-panel"
          onClose={panel.onClose}
          footer={
            <AtomButton
              label={panel.closeLabel}
              appearance="secondary"
              onPress={panel.onClose}
            />
          }
        >
          {props.detail}
        </AtomModal>
      )}
      {props.overlays}
    </div>
  );
}

/** Whether the details wrapped below the list, kept up to date on resize. */
function useIsWrapped(
  masterRef: RefObject<HTMLDivElement | null>,
  detailRef: RefObject<HTMLDivElement | null>,
): boolean {
  const [isWrapped, setIsWrapped] = useState(false);
  useLayoutEffect(() => {
    const masterElement = masterRef.current;
    const detailElement = detailRef.current;
    const parent = masterElement?.parentElement;
    if (!masterElement || !detailElement || !parent) {
      return;
    }
    const measure = () =>
      setIsWrapped(detailElement.offsetTop > masterElement.offsetTop);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    return () => observer.disconnect();
  }, [masterRef, detailRef]);
  return isWrapped;
}
