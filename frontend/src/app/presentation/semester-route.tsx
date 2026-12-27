import {
  getRouteApi,
  useNavigate,
  useParams,
  useSearch,
} from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { OrgDataSection } from "../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgPersonGrid } from "../../design-system/organisms/person-grid/org-person-grid.tsx";
import type { PersonGridGroup } from "../../design-system/organisms/person-grid/org-person-grid.tsx";
import { TemplateProfile } from "../../design-system/templates/profile/template-profile.tsx";
import { SemesterLeibSection } from "../../features/bierfamilie/presentation/entry/semester-leib-section";
import { SemesterEventsSection } from "../../features/events/presentation/entry/semester-events-section";
import { SemesterStatusSection } from "../../features/members/presentation/entry/semester-status-section";
import type { SemesterOffices } from "../../features/semesters/presentation/entry/use-semester-chargen";
import { appMessages } from "./messages/app-messages";
import { profileHref, showsPage } from "./navigation";
import { ProblemPage } from "./problem-page";
import {
  SEMESTER_ORIGINS,
  type SemesterOrigin,
  semesterOriginOf,
} from "./semester-origin";
import {
  type SemesterNeighbour,
  useSemesterLookup,
  useSemesterPage,
} from "./use-home-timeline";

const shell = getRouteApi("/shell");

/**
 * The page of one semester at /app/semesters/<id>: its days, who held
 * its Chargen and Ämter, then the sections of other features about it.
 * Its back button leads to the page it was opened from, else to the
 * semester list, or to the overview for users without it. A missing semester and one the user may not see show
 * "Seite nicht gefunden".
 */
export function SemesterRoute(): ReactElement | null {
  const { semesterId } = useParams({ from: "/shell/semesters/$semesterId" });
  const { von } = useSearch({ from: "/shell/semesters/$semesterId" });
  const navigate = useNavigate();
  const lookup = useSemesterLookup(semesterId);
  const { user } = shell.useRouteContext();
  const labels = useMessages(appMessages);
  switch (lookup.kind) {
    case "missing":
      return (
        <ProblemPage
          problem="not-found"
          onAction={() => {
            void navigate({ to: "/" });
          }}
        />
      );
    case "loading":
      return null;
    case "found":
      return (
        <SemesterPage
          semester={lookup.semester}
          nextStartsOn={lookup.nextStartsOn}
          neighbours={lookup.neighbours}
          back={semesterBack(
            semesterOriginOf(von, showsPage(user, "/manage/semesters")),
            labels,
            navigate,
          )}
          onOpenSemester={(id) => {
            void navigate({
              to: "/semesters/$semesterId",
              params: { semesterId: id },
              search: { von },
            });
          }}
          sections={(from, to) => (
            <>
              <SemesterStatusSection
                from={from}
                to={to}
                profileHref={profileHref}
              />
              <SemesterLeibSection
                from={from}
                to={to}
                profileHref={profileHref}
              />
              <SemesterEventsSection from={from} to={to} />
            </>
          )}
        />
      );
  }
}

function semesterBack(
  origin: SemesterOrigin,
  labels: (typeof appMessages)["de-DE"],
  navigate: ReturnType<typeof useNavigate>,
): { label: string; onPress: () => void } {
  switch (origin) {
    case SEMESTER_ORIGINS.semesters:
      return {
        label: labels.manage.semesters,
        onPress: () => void navigate({ to: "/manage/semesters" }),
      };
    case SEMESTER_ORIGINS.home:
      return {
        label: labels.navigation.home,
        onPress: () =>
          void navigate({ to: "/", search: { ansicht: "zeitstrahl" } }),
      };
  }
}

/**
 * A semester's page. sections renders what other features add, for the
 * days from from to before to, each YYYY-MM-DD. The header leads to the
 * older and the newer semester.
 */
function SemesterPage(props: {
  back: { readonly label: string; readonly onPress: () => void };
  semester: SemesterOffices;
  nextStartsOn: string | undefined;
  neighbours: readonly SemesterNeighbour[];
  onOpenSemester: (semesterId: string) => void;
  sections: (from: string, to: string) => ReactNode;
}): ReactElement {
  const messages = useMessages(appMessages).semester;
  const page = useSemesterPage(props.semester, props.nextStartsOn);
  return (
    <TemplateProfile
      header={{
        title: page.title,
        description: page.description,
        back: props.back,
        secondaryActions: props.neighbours.map((neighbour) => ({
          label: neighbour.label,
          onPress: () => props.onOpenSemester(neighbour.semesterId),
        })),
      }}
      sections={
        <>
          <Offices
            title={messages.chargen}
            group={page.chargen}
            emptyText={messages.noChargen}
          />
          <Offices
            title={messages.aemter}
            group={page.aemter}
            emptyText={messages.noAemter}
          />
          {props.sections(page.from, page.to)}
        </>
      }
    />
  );
}

function Offices(props: {
  title: string;
  group: PersonGridGroup;
  emptyText: string;
}): ReactElement {
  return (
    <OrgDataSection
      title={props.title}
      rows={[]}
      content={
        <OrgPersonGrid
          label={props.title}
          groups={[props.group]}
          emptyText={props.emptyText}
          layout="list"
        />
      }
    />
  );
}
