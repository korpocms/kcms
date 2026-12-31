import { describe, expect, it } from "vitest";
import { type TaskSources, taskItemsOf } from "./home-tasks";
import { appMessages } from "./messages/app-messages";

const NOTHING: TaskSources = {
  requests: 0,
  semesters: { withoutChargen: [], undischarged: undefined },
  missingPhotos: 0,
  update: undefined,
  profile: [],
  bierfamilie: [],
};

const ACTIONS = {
  openUploadForMissing: () => {},
  confirm: () => {},
  semesterHref: (semesterId: string) => `/app/?semester=${semesterId}`,
};

const items = (sources: Partial<TaskSources>) =>
  taskItemsOf(
    { ...NOTHING, ...sources },
    ACTIONS,
    appMessages["de-DE"].home,
    String,
  );

const SS_2026 = { id: "s1", displayName: "SS 2026" };

describe("taskItemsOf", () => {
  it("opens the semester of a Chargen task", () => {
    expect(
      items({
        semesters: {
          withoutChargen: [SS_2026],
          undischarged: { semester: { id: "s0", displayName: "WS" }, count: 2 },
        },
      }).map((item) => item.action),
    ).toEqual([{ href: "/app/?semester=s1" }, { href: "/app/?semester=s0" }]);
  });

  it("shows nothing when nothing is left to do", () => {
    expect(items({})).toEqual([]);
    expect(
      items({ semesters: { withoutChargen: [], undischarged: undefined } }),
    ).toEqual([]);
  });

  it("leaves out a counted task once its count is 0", () => {
    expect(
      items({
        requests: 0,
        missingPhotos: 0,
        semesters: {
          withoutChargen: [],
          undischarged: { semester: SS_2026, count: 0 },
        },
      }),
    ).toEqual([]);
  });

  it("shows each counted task with its count in its name", () => {
    const shown = items({
      requests: 2,
      missingPhotos: 7,
      semesters: {
        withoutChargen: [],
        undischarged: { semester: SS_2026, count: 3 },
      },
    });
    expect(
      shown.map((item) => [item.id, item.count, item.accessibleLabel]),
    ).toEqual([
      ["requests", 2, "Registrierungen freigeben: 2 offen"],
      ["discharge", 3, "Chargen dechargieren: 3 offen"],
      ["photos", 7, "Veranstaltungen ohne Fotos: 7"],
    ]);
  });

  it("names each semester without Chargen apart", () => {
    const shown = items({
      semesters: {
        withoutChargen: [SS_2026, { id: "s2", displayName: "WS 2026/27" }],
        undischarged: undefined,
      },
    });
    expect(shown.map((item) => item.accessibleLabel)).toEqual([
      "Chargen eintragen: SS 2026",
      "Chargen eintragen: WS 2026/27",
    ]);
  });

  it.each([
    ["available", "Update installieren"],
    ["failed", "Update fehlgeschlagen"],
  ] as const)("leads to the updates while one is %s", (kind, label) => {
    expect(items({ update: { kind, version: "1.1.0" } })).toEqual([
      expect.objectContaining({
        label,
        detail: "1.1.0",
        accessibleLabel: `${label}: 1.1.0`,
        action: { href: "/app/system/updates" },
      }),
    ]);
  });

  it("shows an update after the other administrative tasks", () => {
    const shown = items({
      requests: 1,
      missingPhotos: 1,
      update: { kind: "available", version: "1.1.0" },
      profile: [{ kind: "photo-missing" }],
    });
    expect(shown.map((item) => item.id)).toEqual([
      "requests",
      "photos",
      "update",
      "photo-missing",
    ]);
  });

  it("confirms an address right there, showing the address", () => {
    const [address] = items({
      profile: [
        {
          kind: "confirm-address",
          addressIndex: 0,
          addressLabel: "Heimat",
          addressText: "Hauptstraße 1, 12345 Musterstadt",
        },
      ],
    });
    expect(address?.label).toBe("Adresse bestätigen");
    expect(address?.detail).toBe("Hauptstraße 1, 12345 Musterstadt (Heimat)");
    expect(address?.accessibleLabel).toBe(
      "Adresse bestätigen: Hauptstraße 1, 12345 Musterstadt (Heimat)",
    );
    expect(address?.action).toMatchObject({
      label: "Bestätigen",
      alternative: { label: "Ändern", href: "/app/profile" },
    });
  });
});
