import type { ReactElement, ReactNode } from "react";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { MolStatTile } from "../../molecules/stat-tile/mol-stat-tile.tsx";
import type { StatTileStatusRole } from "../../molecules/stat-tile/roles/stat-tile-status-role.ts";
import {
  aside,
  dashboard,
  figure,
  figures,
  main,
  panel,
  panelBody,
} from "./org-dashboard.css.ts";

/**
 * A headline figure of a dashboard, as MolStatTile shows it.
 */
export type DashboardFigure = {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly comparison?: string;
  readonly status?: StatTileStatusRole;
  readonly statusLabel?: string;
};

/**
 * A panel of a dashboard: its content, such as a chart or a table, under
 * an optional title, and an optional aside, such as the list of the
 * chart's series.
 */
export type DashboardPanel = {
  readonly id: string;
  readonly title?: string;
  readonly content: ReactNode;
  readonly aside?: ReactNode;
};

/**
 * Figures and panels about one subject, such as the health of a system:
 * under the heading figuresTitle the headline figures in a row of tiles
 * that wraps on narrow screens, then under the heading panelsTitle the
 * panels below each other, each a card. A panel's aside stands beside
 * its content where both fit, as tall as the content, and below it on a
 * phone, as tall as its own content up to the height of a plot; longer
 * content scrolls in the aside, so it never makes a panel taller than
 * its content beside it. Both headings are
 * of the second level, so the titles of the panels and of their charts
 * follow them.
 */
export function OrgDashboard(props: {
  figuresTitle: string;
  figures: readonly DashboardFigure[];
  panelsTitle: string;
  panels: readonly DashboardPanel[];
}): ReactElement {
  return (
    <div className={dashboard}>
      {props.figures.length > 0 && (
        <AtomText text={props.figuresTitle} font="title" element="h2" />
      )}
      {props.figures.length > 0 && (
        <ul className={figures} aria-label={props.figuresTitle}>
          {props.figures.map((entry) => (
            <li key={entry.id} className={figure}>
              <MolStatTile
                label={entry.label}
                value={entry.value}
                comparison={entry.comparison}
                status={entry.status}
                statusLabel={entry.statusLabel}
              />
            </li>
          ))}
        </ul>
      )}
      {props.panels.length > 0 && (
        <AtomText text={props.panelsTitle} font="title" element="h2" />
      )}
      {props.panels.map((entry) => (
        <section key={entry.id} className={panel}>
          {entry.title !== undefined && (
            <AtomText text={entry.title} font="label" element="h3" />
          )}
          <div className={panelBody}>
            <div className={main}>{entry.content}</div>
            {entry.aside !== undefined && (
              <div className={aside}>{entry.aside}</div>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
