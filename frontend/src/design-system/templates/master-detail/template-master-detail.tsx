import {
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomFilterMenu } from "../../atoms/filter-menu/atom-filter-menu.tsx";
import {
  backAction,
  besideSearch,
  columns,
  detail,
  hiddenMaster,
  master,
  masterSearch,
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
 * masterFilter, the filter menu of the list, sits in one row with the
 * toolbar.
 * With narrowPanel, narrow screens show either the list or, while isOpen,
 * the details on their own with a button back to the list above them,
 * which calls onClose; an endless list needs this, since nothing below
 * it can be reached. overlays, such as dialogs and toasts, stay rendered
 * whichever shows.
 */
export function TemplateMasterDetail(props: {
  navigation: ReactNode;
  master: ReactNode;
  detail: ReactNode;
  masterToolbar?: ReactNode;
  masterFilter?: ComponentProps<typeof AtomFilterMenu>;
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
  const showsDetailOnly = panel?.isOpen === true;
  return (
    <div className={page}>
      {!showsDetailOnly && props.navigation}
      <div className={columns} data-wrapped={isWrapped || undefined}>
        {/* Stays in the layout, without height, while the details show on
            their own, so the columns keep telling whether they wrap. */}
        <div
          ref={masterRef}
          className={`${master} ${showsDetailOnly ? hiddenMaster : ""}`}
          aria-hidden={showsDetailOnly || undefined}
        >
          {hasToolbar && (
            <div className={masterToolbar}>
              <div className={masterSearch}>{props.masterToolbar}</div>
              {props.masterFilter && (
                <div className={besideSearch}>
                  <AtomFilterMenu {...props.masterFilter} />
                </div>
              )}
            </div>
          )}
          {props.master}
        </div>
        <div
          ref={detailRef}
          className={`${detail} ${hasToolbar ? stickyDetail : ""}`}
        >
          {panel?.isOpen && (
            <div className={backAction}>
              <AtomButton
                label={panel.closeLabel}
                appearance="secondary"
                onPress={panel.onClose}
              />
            </div>
          )}
          {(panel === undefined || panel.isOpen) && props.detail}
        </div>
      </div>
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
