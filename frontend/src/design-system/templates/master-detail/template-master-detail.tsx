import type { ReactElement, ReactNode } from "react";
import { columns, detail, master, page } from "./template-master-detail.css.ts";

/**
 * A page that lists entries next to the details of the chosen one, with
 * a navigation, such as a page header, above both. On narrow screens the
 * details follow the list.
 */
export function TemplateMasterDetail(props: {
  navigation: ReactNode;
  master: ReactNode;
  detail: ReactNode;
}): ReactElement {
  return (
    <div className={page}>
      {props.navigation}
      <div className={columns}>
        <div className={master}>{props.master}</div>
        <div className={detail}>{props.detail}</div>
      </div>
    </div>
  );
}
