import { getRouteApi, useNavigate } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { DatePanel } from "../../features/chargieren/presentation/entry/date-panel";
import { EventPanel } from "../../features/events/presentation/entry/event-panel";
import { PersonPanel } from "../../features/members/presentation/entry/person-panel";
import { SemesterPanel } from "../../features/semesters/presentation/entry/semester-panel";
import { MemberProfile } from "./member-profile";
import { chargierenDateHref, memberHrefFor } from "./navigation";
import { SEMESTER_ORIGINS } from "./semester-origin";
import { useHostMark } from "./use-host-mark";
import type { OverviewRecords } from "./use-home-overview";

const shell = getRouteApi("/shell");

/**
 * The panels of the records the overview's entries open, the same as on
 * the pages of the semesters, the events with the Chargiertermine, and
 * the people; each grows into the record's page.
 */
export function HomeRecordPanels(props: {
  records: OverviewRecords;
}): ReactElement {
  const { records } = props;
  const { user } = shell.useRouteContext();
  const navigate = useNavigate();
  return (
    <>
      <SemesterPanel
        semesterId={records.semesterId}
        onClose={records.onClose}
        onOpenPage={(semesterId) => {
          void navigate({
            to: "/semesters/$semesterId",
            params: { semesterId },
            search: { von: SEMESTER_ORIGINS.home },
          });
        }}
      />
      <EventPanel
        slug={records.eventSlug}
        onClose={records.onClose}
        onOpenPage={(slug) => {
          void navigate({ to: "/events/$slug", params: { slug } });
        }}
      />
      <DatePanel
        slug={records.chargierenSlug}
        dateHref={chargierenDateHref}
        useHostMark={useHostMark}
        memberHref={memberHrefFor(user)}
        onClose={records.onClose}
        onOpenPage={(slug) => {
          void navigate({ to: "/chargieren/$slug", params: { slug } });
        }}
      />
      <PersonPanel
        memberId={records.memberId}
        profile={(memberId) => <MemberProfile memberId={memberId} />}
        onClose={records.onClose}
        onExpand={(memberId) => {
          void navigate({ to: "/profile/$memberId", params: { memberId } });
        }}
      />
    </>
  );
}
