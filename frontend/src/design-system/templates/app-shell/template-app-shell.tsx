import {
  type ReactElement,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from "react";
import { AtomFullScreenPanel } from "../../atoms/full-screen-panel/atom-full-screen-panel.tsx";
import {
  type RecordPanelHost,
  RecordPanelHostContext,
} from "../../organisms/record-panel/record-panel-host.ts";
import { besideTheSidebar, useMediaQuery } from "../../tokens/media.ts";
import {
  actions,
  brand,
  content,
  contentHidden,
  page,
  recordSlot,
  recordSlotExpanded,
  hiddenSearch,
  search,
  shell,
  sidebar,
  topBar,
  topBarEnd,
} from "./template-app-shell.css.ts";

/**
 * The frame of the pages of a signed-in app. Where the content keeps at
 * least the width of the sidebar beside it, a sidebar shows the app's
 * name at the top, the navigation below it, and actions such as signing
 * out at the bottom, with the content of the page beside it. On a phone,
 * narrower than that, a top bar above the content shows the app's name
 * and a menu button instead; the menu opens over the whole screen with
 * the navigation and the actions. menu names the button and the menu,
 * with badgeLabel when something waits in it, and controls whether it is
 * open; it closes when a link in it is pressed. search, such as a button
 * that opens a search, sits between the name and the navigation, in the
 * sidebar or in the opened menu. It is rendered once, so what it opens,
 * such as a dialog, exists only once; while the menu is closed it stays
 * rendered but hidden, so its keyboard shortcut still works. The page
 * stands on the ground of the window as a card; a record panel opened
 * from it (OrgRecordPanel) stands beside it as a second card where the
 * window is wide enough, and takes the page's place while expanded.
 */
export function TemplateAppShell(props: {
  brand: ReactNode;
  navigation: ReactNode;
  actions: ReactNode;
  content: ReactNode;
  search?: ReactNode;
  menu: {
    readonly label: string;
    readonly closeLabel: string;
    readonly badgeLabel?: string;
    readonly isOpen: boolean;
    readonly onOpenChange: (isOpen: boolean) => void;
  };
}): ReactElement {
  const isBesideTheSidebar = useMediaQuery(besideTheSidebar);
  const [recordElement, setRecordElement] = useState<HTMLElement | null>(null);
  const [owners, setOwners] = useState<readonly string[]>([]);
  const [expandedOwner, setExpandedOwner] = useState<string | null>(null);
  const owner = owners.at(-1) ?? null;
  const isRecordExpanded = owner !== null && expandedOwner === owner;
  const claim = useCallback((id: string) => {
    setOwners((current) => [...current.filter((entry) => entry !== id), id]);
    return () => {
      setOwners((current) => current.filter((entry) => entry !== id));
      setExpandedOwner((current) => (current === id ? null : current));
    };
  }, []);
  const setExpanded = useCallback((id: string, isExpanded: boolean) => {
    setExpandedOwner((current) =>
      isExpanded ? id : current === id ? null : current,
    );
  }, []);
  const recordHost = useMemo<RecordPanelHost>(
    () => ({ element: recordElement, owner, claim, setExpanded }),
    [recordElement, owner, claim, setExpanded],
  );
  const isSearchInMenu = !isBesideTheSidebar && props.menu.isOpen;
  const searchSlot =
    props.search === undefined ? null : (
      <div className={search}>{props.search}</div>
    );
  return (
    <div className={shell}>
      <div className={topBar}>
        <div className={brand}>{props.brand}</div>
        <div className={topBarEnd}>
          {isBesideTheSidebar || isSearchInMenu ? null : (
            <div className={hiddenSearch}>{searchSlot}</div>
          )}
          <AtomFullScreenPanel
            label={props.menu.label}
            closeLabel={props.menu.closeLabel}
            badgeLabel={props.menu.badgeLabel}
            isOpen={props.menu.isOpen}
            onOpenChange={props.menu.onOpenChange}
            header={props.brand}
            footer={props.actions}
          >
            {isSearchInMenu ? searchSlot : null}
            {props.navigation}
          </AtomFullScreenPanel>
        </div>
      </div>
      <div className={sidebar}>
        <div className={brand}>{props.brand}</div>
        {isBesideTheSidebar ? searchSlot : null}
        <div>{props.navigation}</div>
        <div className={actions}>{props.actions}</div>
      </div>
      <div className={page}>
        <RecordPanelHostContext.Provider value={recordHost}>
          <div
            className={`${content} ${isRecordExpanded ? contentHidden : ""}`}
          >
            {props.content}
          </div>
        </RecordPanelHostContext.Provider>
        <div
          ref={setRecordElement}
          className={`${recordSlot} ${isRecordExpanded ? recordSlotExpanded : ""}`}
        />
      </div>
    </div>
  );
}
