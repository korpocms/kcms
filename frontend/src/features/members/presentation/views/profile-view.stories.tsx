import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import {
  type LoadedProfile,
  type ProfileAddressForm,
  ProfileView,
} from "./profile-view";

const moritz: LoadedProfile = {
  kind: "loaded",
  name: "Moritz Fischer",
  nickname: { kind: "text", text: "Kiste" },
  picture: { kind: "empty" },
  originalPicture: { kind: "empty" },
  badges: [
    { label: "Bursch", tone: "primary" },
    { label: "Consenior", tone: "success" },
  ],
  birthday: "none",
  email: { kind: "text", text: "moritz.fischer@example.org" },
  mobile: { kind: "text", text: "+49 151 2345678" },
  phone: { kind: "empty" },
  canEdit: true,
  isAdministrator: false,
  vita: "Studiert **Maschinenbau** an der FH Münster.\n\n### In der Verbindung\n- Schriftwart im SoSe 2025",
  birthDate: { kind: "day", day: "2003-03-14" },
  birthPlace: { kind: "text", text: "Münster" },
  addresses: [
    {
      label: "Semesteranschrift",
      lines: [
        { part: "street", value: "Musterstraße 1" },
        { part: "place", value: "48143 Münster" },
        { part: "country", value: "Deutschland" },
      ],
    },
  ],
  lifeline: [
    {
      id: "s1",
      date: { kind: "day", day: "2022-10-15" },
      title: "Fux",
      detail: { kind: "empty" },
      source: { kind: "status" },
      glyph: "first-status",
      isCurrent: false,
      isDischarged: false,
    },
    {
      id: "b1",
      date: { kind: "day", day: "2022-10-15" },
      title: "Leibfux von Simon Seidel",
      detail: { kind: "empty" },
      source: { kind: "named", text: "Bierfamilie" },
      glyph: "leib",
      isCurrent: false,
      isDischarged: false,
    },
    {
      id: "s2",
      date: { kind: "day", day: "2023-10-14" },
      title: "Bursch",
      detail: { kind: "empty" },
      source: { kind: "status" },
      glyph: "status",
      isCurrent: true,
      isDischarged: false,
    },
    {
      id: "p1",
      date: { kind: "label", text: "SoSe 2025" },
      title: "Schriftwart",
      detail: { kind: "text", text: "Amt" },
      source: { kind: "named", text: "Ämter" },
      glyph: "office",
      isCurrent: false,
      isDischarged: false,
    },
    {
      id: "p2",
      date: { kind: "label", text: "WS 2026/27" },
      title: "Consenior",
      detail: { kind: "text", text: "Charge" },
      source: { kind: "named", text: "Chargen" },
      glyph: "charge",
      isCurrent: true,
      isDischarged: false,
    },
  ],
  filter: [
    { id: "status", label: { kind: "status" }, isShown: true },
    {
      id: "Bierfamilie",
      label: { kind: "named", text: "Bierfamilie" },
      isShown: true,
    },
    { id: "Ämter", label: { kind: "named", text: "Ämter" }, isShown: true },
    { id: "Chargen", label: { kind: "named", text: "Chargen" }, isShown: true },
  ],
  dialog: { kind: "none" },
  notice: { kind: "none" },
  busy: "enabled",
};

const address: ProfileAddressForm = {
  title: { kind: "label", text: "Heimatanschrift" },
  label: "Heimatanschrift",
  supplement: "",
  street: "Lindenweg",
  houseNumber: "12",
  postcode: "59269",
  city: "Beckum",
  region: "",
  country: "Deutschland",
  labelProblem: "none",
  streetProblem: "none",
  postcodeProblem: "none",
  cityProblem: "none",
  countryProblem: "none",
};

const meta = preview.meta({
  title: "Features/Members/Profile",
  component: ProfileView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: moritz,
    sections: (
      <OrgDataSection
        title="Kartellverband"
        rows={[{ label: "KV-Nummer", value: "B1234" }]}
        action={{ label: "Bearbeiten", onPress: () => {} }}
      />
    ),
    back: { kind: "people", onPress: fn() },
    onShare: fn(),
    onEdit: fn(),
    onDialogClose: fn(),
    onDialogSubmit: fn(),
    onPersonalChange: fn(),
    onContactChange: fn(),
    onVitaChange: fn(),
    onAddressChange: fn(),
    onAddAddress: fn(),
    onRemoveAddress: fn(),
    onPhotoSelect: fn(),
    onCropChange: fn(),
    onPhotoView: fn(),
    onRemovePhoto: fn(),
    onFilterChange: fn(),
    onFilterReset: fn(),
  },
});

export const Loaded = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 1, name: "Moritz Fischer" })[0],
    ).toBeVisible();
    await expect(canvas.getAllByText("Maschinenbau")[0]).toBeVisible();
    await expect(canvas.getAllByText("Consenior")[0]).toBeVisible();
    await userEvent.click(
      canvas.getAllByRole("button", {
        name: "Teilen",
      })[0] as HTMLElement,
    );
    await expect(args.onShare).toHaveBeenCalledTimes(1);
    await userEvent.click(
      canvas.getAllByRole("button", {
        name: "Personen",
      })[0] as HTMLElement,
    );
    await expect(
      (args.back as { readonly onPress: () => void }).onPress,
    ).toHaveBeenCalledTimes(1);
  },
});

/** On the member's birthday a chip says so beside the status. */
export const BirthdayToday = meta.story({
  args: { state: { ...moritz, birthday: "today" } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Hat heute Geburtstag")[0]).toBeVisible();
  },
});

/** An administrator's profile says so beside the status. */
export const Administrator = meta.story({
  args: { state: { ...moritz, isAdministrator: true } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Administrator")[0]).toBeVisible();
  },
});

export const ReadOnly = meta.story({
  args: {
    state: {
      ...moritz,
      canEdit: false,
      nickname: { kind: "empty" },
      vita: "",
      birthDate: { kind: "empty" },
      addresses: [],
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: "Foto ändern" }),
    ).toHaveLength(0);
    await expect(canvas.getAllByText("Noch keine Vita.")[0]).toBeVisible();
  },
});

export const PersonalPanel = meta.story({
  args: {
    state: {
      ...moritz,
      dialog: {
        kind: "personal",
        nickname: "Kiste",
        birthDate: "2003-03-14",
        birthPlace: "Münster",
        birthDateProblem: "none",
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [field] = body.getAllByRole("textbox", { name: "Spitzname" });
    await userEvent.type(field as HTMLElement, "!");
    await expect(args.onPersonalChange).toHaveBeenCalledWith(
      "nickname",
      expect.stringContaining("!"),
    );
  },
});

export const ContactPanel = meta.story({
  args: {
    state: {
      ...moritz,
      dialog: {
        kind: "contact",
        email: "kein-mail",
        mobile: "anrufen",
        phone: "",
        emailProblem: "invalid",
        mobileProblem: "invalid",
        phoneProblem: "none",
      },
      notice: { kind: "refused", reason: "invalid-email" },
    },
  },
});

export const VitaPanel = meta.story({
  args: { state: { ...moritz, dialog: { kind: "vita", vita: moritz.vita } } },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.getAllByText("Vorschau")[0]).toBeVisible();
  },
});

export const AddressesPanel = meta.story({
  args: {
    state: {
      ...moritz,
      dialog: {
        kind: "addresses",
        canAdd: true,
        addresses: [
          address,
          {
            ...address,
            title: { kind: "number", number: 2 },
            label: "",
            labelProblem: "missing",
          },
        ],
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      body
        .getAllByRole("button", {
          name: "Adresse hinzufügen",
        })
        .at(-1) as HTMLElement,
    );
    await expect(args.onAddAddress).toHaveBeenCalledTimes(1);
    await userEvent.click(
      body
        .getAllByRole("button", {
          name: "Adresse 2 entfernen",
        })
        .at(-1) as HTMLElement,
    );
    await expect(args.onRemoveAddress).toHaveBeenCalledWith(1);
  },
});

export const FourAddresses = meta.story({
  args: {
    state: {
      ...moritz,
      dialog: {
        kind: "addresses",
        canAdd: false,
        addresses: [address, address, address, address],
      },
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(
      body.getAllByText(
        "Höchstens vier Adressen. Entferne eine, um eine neue hinzuzufügen.",
      )[0],
    ).toBeVisible();
  },
});

export const PhotoPanel = meta.story({
  args: {
    state: {
      ...moritz,
      dialog: { kind: "photo", hasPhoto: true, step: { kind: "choose" } },
      notice: { kind: "photo-too-large" },
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      body
        .getAllByRole("button", { name: "Foto entfernen" })
        .at(-1) as HTMLElement,
    );
    await expect(args.onRemovePhoto).toHaveBeenCalledTimes(1);
  },
});

export const CropPanel = meta.story({
  args: {
    state: {
      ...moritz,
      dialog: {
        kind: "photo",
        hasPhoto: true,
        step: {
          kind: "crop",
          src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Crect width='300' height='200' fill='%2387a9c9'/%3E%3Ccircle cx='150' cy='90' r='50' fill='%23f2d27a'/%3E%3C/svg%3E",
          width: 300,
          height: 200,
          crop: { x: 50, y: 0, size: 200 },
        },
      },
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      body.getAllByRole("button", { name: "Vergrößern" }).at(-1) as HTMLElement,
    );
    await expect(args.onCropChange).toHaveBeenCalledWith({
      x: 70,
      y: 20,
      size: 160,
    });
    await userEvent.click(
      body.getAllByRole("button", { name: "Speichern" }).at(-1) as HTMLElement,
    );
    await expect(args.onDialogSubmit).toHaveBeenCalledTimes(1);
  },
});

export const NoOwnMember = meta.story({
  args: { state: { kind: "no-own-member" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Kein Mitglied verknüpft")[0],
    ).toBeVisible();
  },
});

export const NotFound = meta.story({
  args: { state: { kind: "not-found" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Seite nicht gefunden" })[0],
    ).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { state: { kind: "loading" } },
});

export const LoadFailed = meta.story({
  args: { state: { kind: "failed" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Daten konnten nicht geladen werden.")[0],
    ).toBeVisible();
  },
});
