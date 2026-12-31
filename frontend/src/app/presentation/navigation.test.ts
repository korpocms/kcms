import { describe, expect, it } from "vitest";
import type { ResultTarget } from "../../features/omnisearch/presentation/entry/omnibox";
import { validateGlobalSearch, withoutGlobalSearch } from "./global-search";
import {
  appNavigation,
  filesSearchHref,
  globalSearchHrefOver,
  type NavigationUser,
  resultHref,
  searchViewHref,
  showsPage,
  systemStartPath,
  technicalLogHref,
} from "./navigation";
import { appMessages } from "./messages/app-messages";

const MEMBER: NavigationUser = {
  managesMembers: false,
  editsMembers: false,
  managesSemesters: false,
  managesEvents: false,
  sendsCirculars: false,
  managesRegistrations: false,
  managesGroupPermissions: false,
  managesUsers: false,
  administersUsers: false,
  readsTechnicalLog: false,
  readsHealth: false,
  managesUpdates: false,
  seesPhotos: false,
  seesOrganizations: false,
  managesOrganizations: false,
  editsPages: false,
  configures: {},
};

const BOARD: NavigationUser = {
  ...MEMBER,
  managesMembers: true,
  managesSemesters: true,
};

const ADMINISTRATOR: NavigationUser = {
  ...BOARD,
  administersUsers: true,
  readsTechnicalLog: true,
  readsHealth: true,
  managesUpdates: true,
};

const LOG_READER: NavigationUser = { ...MEMBER, readsTechnicalLog: true };

const TARGET: ResultTarget = {
  type: "member",
  id: null,
  directoryId: null,
  semesterId: null,
  positionId: null,
  memberId: null,
};

describe("resultHref", () => {
  it("opens a member's record for those who manage members, else the profile", () => {
    const target = { ...TARGET, id: "m-1" };
    expect(resultHref(target, BOARD)).toBe("/app/manage/members/m-1");
    expect(resultHref(target, MEMBER)).toBe("/app/profile/m-1");
  });

  it("opens the semester of a semester and of a Charge or Amt", () => {
    expect(resultHref({ ...TARGET, type: "semester", id: "s-1" }, MEMBER)).toBe(
      "/app/semesters/s-1",
    );
    expect(
      resultHref(
        {
          ...TARGET,
          type: "assignment",
          semesterId: "s-2",
          positionId: "p-1",
          memberId: "m-1",
        },
        MEMBER,
      ),
    ).toBe("/app/semesters/s-2");
  });

  it("opens a folder itself and a file in its folder", () => {
    expect(
      resultHref({ ...TARGET, type: "directory", id: "d-1" }, MEMBER),
    ).toBe("/app/dateiablage/d-1");
    expect(
      resultHref(
        { ...TARGET, type: "file", id: "f-1", directoryId: "d-2" },
        MEMBER,
      ),
    ).toBe("/app/dateiablage/d-2");
    expect(resultHref({ ...TARGET, type: "file", id: "f-2" }, MEMBER)).toBe(
      "/app/dateiablage",
    );
  });
});

describe("searchViewHref", () => {
  it("opens the view of a kind with the query", () => {
    expect(searchViewHref("member", "Weber status:Fux", BOARD)).toBe(
      "/app/manage/members?q=Weber%20status%3AFux",
    );
    expect(searchViewHref("semester", "WS", BOARD)).toBe(
      "/app/manage/semesters?q=WS",
    );
    expect(searchViewHref("file", "", MEMBER)).toBe("/app/dateiablage");
    expect(searchViewHref("charge", "typ:charge Senior", MEMBER)).toBe(
      "/app/semesters/chargen?q=typ%3Acharge%20Senior",
    );
  });

  it("opens the people page for members without the member list", () => {
    expect(searchViewHref("member", "Weber", MEMBER)).toBe(
      "/app/people?q=Weber",
    );
  });

  it("leads nowhere for a view the user cannot use", () => {
    expect(searchViewHref("semester", "WS", MEMBER)).toBeNull();
  });
});

describe("validateGlobalSearch", () => {
  it("reads the query of the global search as text", () => {
    expect(validateGlobalSearch({ suche: "Weber" })).toEqual({
      suche: "Weber",
    });
    expect(validateGlobalSearch({ suche: 2024 })).toEqual({ suche: "2024" });
    expect(validateGlobalSearch({ suche: "" })).toEqual({ suche: "" });
    expect(validateGlobalSearch({})).toEqual({});
  });

  it("leaves the rest of the address search when it is removed", () => {
    expect(withoutGlobalSearch({ suche: "Weber", q: "x" })).toEqual({ q: "x" });
  });
});

describe("globalSearchHrefOver", () => {
  it("opens the global search over the current page, keeping its query", () => {
    const href = globalSearchHrefOver({
      pathname: "/people",
      searchStr: "?q=jonny",
    });
    expect(href("jonny semester:WS")).toBe(
      "/app/people?q=jonny&suche=jonny+semester%3AWS",
    );
  });

  it("keeps a path that already names /app once", () => {
    expect(
      globalSearchHrefOver({ pathname: "/app/people", searchStr: "" })("x"),
    ).toBe("/app/people?suche=x");
    expect(globalSearchHrefOver({ pathname: "/", searchStr: "" })("x")).toBe(
      "/app/?suche=x",
    );
  });
});

describe("filesSearchHref", () => {
  it("opens the folder the search named, with the rest as the query", () => {
    expect(
      filesSearchHref('Protokoll ordner:"Vorstand/Protokolle"', "d1"),
    ).toBe("/app/dateiablage/d1?q=Protokoll");
    expect(filesSearchHref("ordner:Protokolle", null)).toBe("/app/dateiablage");
  });
});

describe("appNavigation", () => {
  const labels = appMessages["de-DE"];
  const entries = (user: NavigationUser) =>
    appNavigation(
      labels.navigation,
      labels.manage,
      labels.configure,
      labels.system,
      () => false,
      undefined,
      (path) => showsPage(user, path),
    ).map((entry) => entry.label);

  it("leads to the Korporationsverzeichnis after the Dateiablage for those who may see it", () => {
    expect(entries(MEMBER)).not.toContain("Korporationsverzeichnis");
    const shown = entries({ ...MEMBER, seesOrganizations: true });
    expect(shown.indexOf("Korporationsverzeichnis")).toBe(
      shown.indexOf("Dateiablage") + 1,
    );
  });

  it("leads to the management of the Korporationen after the semesters for those who may manage them", () => {
    const manageItems = (user: NavigationUser) =>
      appNavigation(
        labels.navigation,
        labels.manage,
        labels.configure,
        labels.system,
        () => false,
        undefined,
        (path) => showsPage(user, path),
      ).flatMap((entry) =>
        "items" in entry ? entry.items.map((item) => item.label) : [],
      );
    expect(manageItems(BOARD)).not.toContain("Korporationen");
    const shown = manageItems({ ...BOARD, managesOrganizations: true });
    expect(shown.indexOf("Korporationen")).toBe(shown.indexOf("Semester") + 1);
  });

  it("keeps the Veranstaltungen current on the page of a Chargiertermin", () => {
    const current = appNavigation(
      labels.navigation,
      labels.manage,
      labels.configure,
      labels.system,
      (path) => path === "/chargieren/$slug",
      undefined,
      (path) => showsPage(MEMBER, path),
    ).filter((entry) => "isCurrent" in entry && entry.isCurrent);
    expect(current.map((entry) => entry.label)).toEqual(["Veranstaltungen"]);
  });

  const systemItems = (user: NavigationUser) =>
    appNavigation(
      labels.navigation,
      labels.manage,
      labels.configure,
      labels.system,
      () => false,
      undefined,
      (path) => showsPage(user, path),
    ).flatMap((entry) =>
      entry.label === "System" && "items" in entry
        ? entry.items.map(({ label, href }) => ({ label, href }))
        : [],
    );
  const log = { label: "Protokoll", href: "/app/system/log" };
  const health = { label: "Zustand", href: "/app/system/health" };
  const updates = { label: "Updates", href: "/app/system/updates" };

  it("shows an administrator the whole system group after the configuration", () => {
    expect(systemItems(ADMINISTRATOR)).toEqual([log, health, updates]);
    const shown = entries(ADMINISTRATOR);
    expect(shown.indexOf("System")).toBe(shown.indexOf("Konfiguration") + 1);
  });

  it("shows only the log to those who may only read the log", () => {
    expect(systemItems(LOG_READER)).toEqual([log]);
    expect(entries(LOG_READER)).not.toContain("Verwaltung");
  });

  it("leaves the system group out for those who may open none of its pages", () => {
    expect(entries(MEMBER)).not.toContain("System");
    expect(entries(BOARD)).not.toContain("System");
  });
});

describe("systemStartPath", () => {
  it("leads to the first page the user may open", () => {
    expect(systemStartPath(ADMINISTRATOR)).toBe("/system/log");
    expect(systemStartPath(LOG_READER)).toBe("/system/log");
    expect(systemStartPath({ ...MEMBER, readsHealth: true })).toBe(
      "/system/health",
    );
  });

  it("leads nowhere for a user who may open none", () => {
    expect(systemStartPath(MEMBER)).toBeUndefined();
  });
});

describe("technicalLogHref", () => {
  it("opens every entry of a request in the log", () => {
    expect(technicalLogHref("abc")).toBe(
      "/app/system/log?correlation=abc&minLevel=debug&range=all",
    );
  });
});
