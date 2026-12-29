import {
  type ReactElement,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from "react";
import { AtomFullScreenPanel } from "../../atoms/full-screen-panel/atom-full-screen-panel.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  type RecordPanelHost,
  RecordPanelHostContext,
} from "../../organisms/record-panel/record-panel-host.ts";
import { besideTheSidebar, useMediaQuery } from "../../tokens/media.ts";
import {
  actions,
  brand,
  content,
  notice,
  noticeSlot,
  page,
  recordSlot,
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
 * window is wide enough. notice, a short text about the app as a whole,
 * such as that something takes longer, lies over the top of the page while
 * it is given, without moving anything or taking the focus; assistive
 * technology announces it when the reader is idle.
 */
export function TemplateAppShell(props: {
  brand: ReactNode;
  navigation: ReactNode;
  actions: ReactNode;
  content: ReactNode;
  search?: ReactNode;
  notice?: string;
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
  const owner = owners.at(-1) ?? null;
  const claim = useCallback((id: string) => {
    setOwners((current) => [...current.filter((entry) => entry !== id), id]);
    return () => {
      setOwners((current) => current.filter((entry) => entry !== id));
    };
  }, []);
  const recordHost = useMemo<RecordPanelHost>(
    () => ({ element: recordElement, owner, claim }),
    [recordElement, owner, claim],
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
          <div className={content}>{props.content}</div>
        </RecordPanelHostContext.Provider>
        <div ref={setRecordElement} className={recordSlot} />
      </div>
      {/* Always there: a live region announces only changes. */}
      <div className={noticeSlot} role="status">
        {props.notice === undefined ? null : (
          <div className={notice}>
            <AtomText text={props.notice} font="body-small" />
          </div>
        )}
      </div>
    </div>
  );
}
