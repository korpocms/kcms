import type { ReactElement } from "react";
import { usePageEditorViewModel } from "../view-models/use-page-editor-view-model";
import { usePagesViewModel } from "../view-models/use-pages-view-model";
import { PageEditorView } from "../views/page-editor-view";
import { PagesView, type SiteLinks } from "../views/pages-view";
import { useWebsiteFacade } from "./website-facade-context";

export type { SiteLinks };

/**
 * The list of the public pages. A page created there opens in the editor
 * through onOpen. site leads to the navigation and the settings of the
 * site, only for users who may change them.
 */
export function PagesScreen(props: {
  pageHref: (pageId: string) => string;
  onOpen: (pageId: string) => void;
  site: SiteLinks;
}): ReactElement {
  const viewModel = usePagesViewModel(useWebsiteFacade(), props.onOpen);
  return (
    <PagesView {...viewModel} pageHref={props.pageHref} site={props.site} />
  );
}

/**
 * The editor of one public page. onBack leads to the list, also once the
 * page is deleted.
 */
export function PageEditorScreen(props: {
  pageId: string;
  onBack: () => void;
}): ReactElement {
  // Another page starts with its own draft.
  return <PageEditor key={props.pageId} {...props} />;
}

function PageEditor(props: {
  pageId: string;
  onBack: () => void;
}): ReactElement {
  const viewModel = usePageEditorViewModel(
    useWebsiteFacade(),
    props.pageId,
    props.onBack,
  );
  return <PageEditorView {...viewModel} onBack={props.onBack} />;
}
