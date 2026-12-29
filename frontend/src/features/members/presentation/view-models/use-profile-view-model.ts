import { type Dispatch, type SetStateAction, useEffect, useState } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useChange } from "../../../../core/query/public-api/use-change";
import { useRead } from "../../../../core/query/public-api/use-read";
import type {
  MemberAddressView,
  MemberProfileView,
  MembersChangeOutcome,
  MembersFacade,
  SaveMemberPhotoOutcome,
  SaveMemberProfileOutcome,
} from "../../domain/public-api/members-facade";
import type {
  LoadedProfile,
  OptionalText,
  ProfileAddressField,
  ProfileAddressForm,
  ProfileDialog,
  ProfileFieldProblem,
  ProfileLifelineEntry,
  ProfileNotice,
  ProfileState,
} from "../views/profile-view";
import { MEMBERS_QUERY_KEY, photoRead, profileRead } from "./member-queries";
import type { ProfileExtras } from "../../domain/public-api/profile-extras";
import {
  blobOf,
  centredCrop,
  cutPhoto,
  type PhotoCrop,
  photoSize,
} from "./photo-cuts";
import { shareVcard, vcardOf } from "./vcard";

/** A member has at most this many addresses. */
const MAX_ADDRESSES = 4;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;
const PHONE = /^\+?[0-9 ()/.-]+$/;

type AddressDraft = Omit<
  ProfileAddressForm,
  | "title"
  | "labelProblem"
  | "streetProblem"
  | "postcodeProblem"
  | "cityProblem"
  | "countryProblem"
> & { readonly latitude: number | null; readonly longitude: number | null };

/**
 * The side panel being edited, with what was typed so far; checked once
 * saving was tried, so problems show only from then on.
 */
type Draft =
  | { readonly kind: "none" }
  | {
      readonly kind: "personal";
      readonly nickname: string;
      readonly birthDate: string;
      readonly birthPlace: string;
      readonly checked: boolean;
    }
  | {
      readonly kind: "contact";
      readonly email: string;
      readonly mobile: string;
      readonly phone: string;
      readonly checked: boolean;
    }
  | { readonly kind: "vita"; readonly vita: string }
  | {
      readonly kind: "addresses";
      readonly addresses: readonly AddressDraft[];
      readonly checked: boolean;
    }
  | { readonly kind: "photo"; readonly pick: PhotoPick | null };

/**
 * A photo waiting to be cut, chosen or the current one: the image, an
 * object URL showing it, its size in pixels, and the square chosen so far.
 */
type PhotoPick = {
  readonly file: Blob;
  readonly url: string;
  readonly width: number;
  readonly height: number;
  readonly crop: PhotoCrop;
};

const NONE: Draft = { kind: "none" };

/** The shorter side a chosen photo needs at least, in pixels. */
const MIN_SIDE = 16;

/**
 * The state and actions of a member's profile page, or with an
 * undefined ID of the caller's own. useExtras adds what other features
 * know, such as offices and Bierfamilie; it gets the member's ID once
 * known. The model only warns early about missing or malformed fields;
 * the server decides.
 */
export function useProfileViewModel(
  facade: MembersFacade,
  memberId: string | undefined,
  useExtras: (memberId: string | undefined) => ProfileExtras,
) {
  const cache = useReadCache();
  const [draft, setDraft] = useState<Draft>(NONE);
  const [notice, setNotice] = useState<ProfileNotice>({ kind: "none" });
  const [hidden, setHidden] = useState<readonly string[]>([]);
  const profile = useRead(profileRead(facade, memberId ?? null));
  const outcome = latestData(profile);
  const found = outcome?.kind === "found" ? outcome.profile : undefined;
  const withPhoto = found?.hasPhoto === true ? found.id : undefined;
  const photo = useRead(
    withPhoto === undefined ? null : photoRead(facade, withPhoto, "square"),
  );
  // The original is large and shown only on request.
  const [isViewingPhoto, setViewingPhoto] = useState(false);
  const originalPhoto = useRead(
    withPhoto !== undefined && isViewingPhoto
      ? photoRead(facade, withPhoto, "original")
      : null,
  );
  // The photo panel starts with the current photo until one is picked;
  // closing the panel cancels the request.
  const currentPhoto = useRead(
    withPhoto !== undefined && draft.kind === "photo" && draft.pick === null
      ? photoRead(facade, withPhoto, "original")
      : null,
  );
  const currentUrl =
    currentPhoto.kind === "loaded" && !currentPhoto.isRefreshing
      ? currentPhoto.data
      : null;
  // ponytail: the cut starts in the middle; store the cut with the photo
  // if members want to keep their last one.
  useEffect(() => {
    if (currentUrl !== null) {
      void pickPhoto(setDraft, blobOf(currentUrl), false);
    }
  }, [currentUrl]);
  const pickUrl = draft.kind === "photo" ? draft.pick?.url : undefined;
  // The object URL of a chosen photo lives as long as it is shown.
  useEffect(
    () => () => {
      if (pickUrl !== undefined) {
        URL.revokeObjectURL(pickUrl);
      }
    },
    [pickUrl],
  );
  const extras = useExtras(found?.id);
  const save = useChange({
    run: (change: () => Promise<ProfileNotice>) => change(),
    onOutcome: (outcome) => {
      setNotice(outcome);
      if (outcome.kind === "none") {
        setDraft(NONE);
      }
    },
    onSettled: () => cache.invalidate(MEMBERS_QUERY_KEY),
  });
  const open = (next: Draft): void => {
    setNotice({ kind: "none" });
    setDraft(next);
  };
  const close = (): void => {
    setNotice({ kind: "none" });
    setDraft(NONE);
  };
  const saveProfile = (current: MemberProfileView, input: Partial<Input>) =>
    save.start(async () =>
      profileNoticeOf(
        await facade.saveProfile(current.id, {
          ...inputOf(current),
          ...input,
        }),
      ),
    );
  const pictureUrl = latestData(photo) ?? null;
  const originalPictureUrl = latestData(originalPhoto) ?? null;

  const state = ((): ProfileState => {
    switch (profile.kind) {
      case "idle":
      case "loading":
        return { kind: "loading" };
      case "failed":
        return { kind: "failed" };
      case "loaded":
        break;
    }
    switch (profile.data.kind) {
      case "no-own-member":
        return { kind: "no-own-member" };
      case "not-found":
        return { kind: "not-found" };
      case "found":
        return loaded(
          profile.data.profile,
          pictureUrl,
          originalPictureUrl,
          extras,
          hidden,
          dialogOf(draft, profile.data.profile.hasPhoto),
          notice,
          save.isRunning ? "pending" : "enabled",
        );
    }
  })();

  return {
    state,
    memberId: found?.id,
    onShare: () => {
      if (found !== undefined) {
        shareVcard(found.name, vcardOf(found, pictureUrl));
      }
    },
    onEdit: (kind: Exclude<ProfileDialog["kind"], "none">) => {
      if (found === undefined) {
        return;
      }
      switch (kind) {
        case "personal":
          return open({
            kind,
            nickname: found.nickname ?? "",
            birthDate: found.birthDate ?? "",
            birthPlace: found.birthPlace ?? "",
            checked: false,
          });
        case "contact":
          return open({
            kind,
            email: found.email ?? "",
            mobile: found.mobile ?? "",
            phone: found.phone ?? "",
            checked: false,
          });
        case "vita":
          return open({ kind, vita: found.vita ?? "" });
        case "addresses":
          return open({
            kind,
            addresses: found.addresses.map(draftOf),
            checked: false,
          });
        case "photo":
          return open({ kind, pick: null });
      }
    },
    onDialogClose: close,
    onDialogSubmit: () => {
      if (found === undefined || draft.kind === "none") {
        return;
      }
      switch (draft.kind) {
        case "personal": {
          setDraft({ ...draft, checked: true });
          if (birthDateProblem(draft.birthDate) !== "none") {
            return;
          }
          return saveProfile(found, {
            nickname: draft.nickname,
            birthDate: optional(draft.birthDate),
            birthPlace: draft.birthPlace,
          });
        }
        case "contact": {
          setDraft({ ...draft, checked: true });
          if (
            [
              emailProblem(draft.email),
              phoneProblem(draft.mobile),
              phoneProblem(draft.phone),
            ].some((problem) => problem !== "none")
          ) {
            return;
          }
          return saveProfile(found, {
            email: draft.email,
            mobile: draft.mobile,
            phone: draft.phone,
          });
        }
        case "vita":
          return saveProfile(found, { vita: draft.vita });
        case "addresses": {
          setDraft({ ...draft, checked: true });
          if (draft.addresses.some((address) => hasProblems(address))) {
            return;
          }
          return saveProfile(found, {
            addresses: draft.addresses.map(addressOf),
          });
        }
        case "photo": {
          const pick = draft.pick;
          if (pick === null) {
            return close();
          }
          return save.start(async () => {
            const cuts = await cutPhoto(pick.file, pick.crop);
            if (cuts === null) {
              return { kind: "photo-unsupported" };
            }
            return photoNoticeOf(
              await facade.savePhoto(found.id, cuts.original, cuts.square),
            );
          });
        }
      }
    },
    onPersonalChange: (
      field: "nickname" | "birthDate" | "birthPlace",
      value: string,
    ) =>
      setDraft((current) =>
        current.kind === "personal" ? { ...current, [field]: value } : current,
      ),
    onContactChange: (field: "email" | "mobile" | "phone", value: string) =>
      setDraft((current) =>
        current.kind === "contact" ? { ...current, [field]: value } : current,
      ),
    onVitaChange: (vita: string) =>
      setDraft((current) =>
        current.kind === "vita" ? { ...current, vita } : current,
      ),
    onAddressChange: (
      index: number,
      field: ProfileAddressField,
      value: string,
    ) =>
      setDraft((current) =>
        current.kind === "addresses"
          ? {
              ...current,
              addresses: current.addresses.map((address, at) =>
                at === index ? { ...address, [field]: value } : address,
              ),
            }
          : current,
      ),
    onAddAddress: () =>
      setDraft((current) =>
        current.kind === "addresses" && current.addresses.length < MAX_ADDRESSES
          ? { ...current, addresses: [...current.addresses, EMPTY_ADDRESS] }
          : current,
      ),
    onRemoveAddress: (index: number) =>
      setDraft((current) =>
        current.kind === "addresses"
          ? {
              ...current,
              addresses: current.addresses.filter((_, at) => at !== index),
            }
          : current,
      ),
    onPhotoSelect: async (file: File) => {
      setNotice({ kind: "none" });
      if (!(await pickPhoto(setDraft, file, true))) {
        setNotice({ kind: "photo-unsupported" });
      }
    },
    onPhotoView: () => setViewingPhoto(true),
    onCropChange: (crop: PhotoCrop) =>
      setDraft((current) =>
        current.kind === "photo" && current.pick !== null
          ? { ...current, pick: { ...current.pick, crop } }
          : current,
      ),
    onRemovePhoto: () => {
      if (found === undefined) {
        return;
      }
      save.start(async () => photoNoticeOf(await facade.removePhoto(found.id)));
    },
    onFilterChange: setHidden,
    onFilterReset: () => setHidden([]),
  };
}

type Input = Parameters<MembersFacade["saveProfile"]>[1];

/**
 * Shows file for cutting while the photo panel is open, replacing a photo
 * picked before only if replace; false if it is unreadable.
 */
async function pickPhoto(
  setDraft: Dispatch<SetStateAction<Draft>>,
  file: Blob,
  replace: boolean,
): Promise<boolean> {
  const size = await photoSize(file);
  if (size === null || Math.min(size.width, size.height) < MIN_SIDE) {
    return false;
  }
  const url = URL.createObjectURL(file);
  const pick: PhotoPick = {
    file,
    url,
    ...size,
    crop: centredCrop(size.width, size.height),
  };
  setDraft((current) => {
    if (current.kind === "photo" && (replace || current.pick === null)) {
      return { ...current, pick };
    }
    // The panel closed, or another photo was chosen, meanwhile.
    URL.revokeObjectURL(url);
    return current;
  });
  return true;
}

function profileNoticeOf(outcome: SaveMemberProfileOutcome): ProfileNotice {
  switch (outcome.kind) {
    case "saved":
      return { kind: "none" };
    case "refused":
      return { kind: "refused", reason: outcome.reason };
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
    case "cancelled":
      return { kind: "failed" };
  }
}

/** The notice after saving or removing the photo. */
function photoNoticeOf(
  outcome: SaveMemberPhotoOutcome | MembersChangeOutcome,
): ProfileNotice {
  switch (outcome.kind) {
    case "done":
      return { kind: "none" };
    case "unsupported-image":
      return { kind: "photo-unsupported" };
    case "too-large":
      return { kind: "photo-too-large" };
    case "refused":
    case "account-needs-member":
    case "serverError":
    case "timeout":
    case "unreachable":
    case "invalidResponse":
    case "cancelled":
      return { kind: "failed" };
  }
}

const EMPTY_ADDRESS: AddressDraft = {
  label: "",
  supplement: "",
  street: "",
  houseNumber: "",
  postcode: "",
  city: "",
  region: "",
  country: "Deutschland",
  latitude: null,
  longitude: null,
};

function loaded(
  profile: MemberProfileView,
  pictureUrl: string | null,
  originalPictureUrl: string | null,
  extras: ProfileExtras,
  hidden: readonly string[],
  dialog: ProfileDialog,
  notice: ProfileNotice,
  busy: "pending" | "enabled",
): LoadedProfile {
  const lifeline = lifelineOf(profile, extras);
  const categories = [
    ...new Set(lifeline.map((entry) => categoryOf(entry.source))),
  ];
  return {
    kind: "loaded",
    name: profile.name,
    nickname: textOf(profile.nickname),
    picture: textOf(pictureUrl),
    originalPicture: textOf(originalPictureUrl),
    badges: [
      ...(profile.status === null
        ? []
        : [{ label: profile.status, tone: "primary" as const }]),
      ...extras.badges.map((label) => ({ label, tone: "success" as const })),
    ],
    birthday: isBirthdayToday(profile.birthDate, new Date()) ? "today" : "none",
    email: textOf(profile.email),
    mobile: textOf(profile.mobile),
    phone: textOf(profile.phone),
    canEdit: profile.canEdit,
    isAdministrator: profile.isAdministrator,
    vita: profile.vita ?? "",
    birthDate:
      profile.birthDate === null
        ? { kind: "empty" }
        : { kind: "day", day: profile.birthDate },
    birthPlace: textOf(profile.birthPlace),
    addresses: profile.addresses.map((address) => ({
      label: address.label,
      lines: [
        ...(address.supplement === null
          ? []
          : [{ part: "supplement" as const, value: address.supplement }]),
        {
          part: "street" as const,
          value: [address.street, address.houseNumber]
            .filter((part) => part !== null)
            .join(" "),
        },
        {
          part: "place" as const,
          value: `${address.postcode} ${address.city}`,
        },
        ...(address.region === null
          ? []
          : [{ part: "region" as const, value: address.region }]),
        { part: "country" as const, value: address.country },
      ],
    })),
    lifeline: lifeline.filter(
      (entry) => !hidden.includes(categoryOf(entry.source)),
    ),
    filter: categories.map((id) => ({
      id,
      label:
        id === "status"
          ? { kind: "status" as const }
          : { kind: "named" as const, text: id },
      isShown: !hidden.includes(id),
    })),
    dialog,
    notice,
    busy,
  };
}

/**
 * The statuses and the steps of other features, ordered by day; on the
 * same day the status comes first. The status in effect today is the
 * current one.
 */
function lifelineOf(
  profile: MemberProfileView,
  extras: ProfileExtras,
): readonly ProfileLifelineEntry[] {
  const today = new Date().toISOString().slice(0, 10);
  const effective = profile.statusHistory.filter(
    (entry) => entry.since <= today,
  );
  const statuses = profile.statusHistory.map((entry, index) => ({
    day: entry.since,
    order: 0,
    entry: {
      id: `status-${entry.since}`,
      ...dateOf(entry.since, extras.semesterOf),
      title: entry.statusName,
      detail: { kind: "empty" as const },
      source: { kind: "status" as const },
      glyph: index === 0 ? ("first-status" as const) : ("status" as const),
      isCurrent: entry === effective.at(-1),
      isDischarged: false,
    },
  }));
  const others = extras.werdegang.map((extra) => ({
    day: extra.day,
    order: 1,
    entry: {
      id: extra.id,
      ...(extra.dateLabel === null
        ? dateOf(extra.day, extras.semesterOf)
        : { date: { kind: "label" as const, text: extra.dateLabel } }),
      title: extra.title,
      detail: textOf(extra.detail),
      source: { kind: "named" as const, text: extra.category },
      glyph: extra.kind,
      isCurrent: extra.isCurrent,
      isDischarged: extra.isDischarged,
    },
  }));
  return [...statuses, ...others]
    .sort((a, b) => a.day.localeCompare(b.day) || a.order - b.order)
    .map((item) => item.entry);
}

function dateOf(
  day: string,
  semesterOf: ProfileExtras["semesterOf"],
): Pick<ProfileLifelineEntry, "date" | "href"> {
  const semester = semesterOf(day);
  return semester === null
    ? { date: { kind: "day", day } }
    : {
        date: { kind: "label", text: semester.name },
        href: semester.href,
      };
}

function categoryOf(source: ProfileLifelineEntry["source"]): string {
  return source.kind === "status" ? "status" : source.text;
}

function dialogOf(draft: Draft, hasPhoto: boolean): ProfileDialog {
  switch (draft.kind) {
    case "none":
    case "vita":
      return draft;
    case "photo":
      return {
        kind: "photo",
        hasPhoto,
        step:
          draft.pick === null
            ? { kind: "choose" }
            : {
                kind: "crop",
                src: draft.pick.url,
                width: draft.pick.width,
                height: draft.pick.height,
                crop: draft.pick.crop,
              },
      };
    case "personal":
      return {
        kind: "personal",
        nickname: draft.nickname,
        birthDate: draft.birthDate,
        birthPlace: draft.birthPlace,
        birthDateProblem: draft.checked
          ? birthDateProblem(draft.birthDate)
          : "none",
      };
    case "contact":
      return {
        kind: "contact",
        email: draft.email,
        mobile: draft.mobile,
        phone: draft.phone,
        emailProblem: draft.checked ? emailProblem(draft.email) : "none",
        mobileProblem: draft.checked ? phoneProblem(draft.mobile) : "none",
        phoneProblem: draft.checked ? phoneProblem(draft.phone) : "none",
      };
    case "addresses":
      return {
        kind: "addresses",
        canAdd: draft.addresses.length < MAX_ADDRESSES,
        addresses: draft.addresses.map((address, index) => {
          const check = (problem: ProfileFieldProblem): ProfileFieldProblem =>
            draft.checked ? problem : "none";
          return {
            ...address,
            title:
              address.label.trim() === ""
                ? { kind: "number" as const, number: index + 1 }
                : { kind: "label" as const, text: address.label.trim() },
            labelProblem: check(required(address.label)),
            streetProblem: check(required(address.street)),
            postcodeProblem: check(required(address.postcode)),
            cityProblem: check(required(address.city)),
            countryProblem: check(required(address.country)),
          };
        }),
      };
  }
}

function hasProblems(address: AddressDraft): boolean {
  return [
    address.label,
    address.street,
    address.postcode,
    address.city,
    address.country,
  ].some((value) => value.trim() === "");
}

function required(value: string): ProfileFieldProblem {
  return value.trim() === "" ? "missing" : "none";
}

// Who was born on 29 February has the birthday on 28 February in other
// years, as on the people page.
function isBirthdayToday(birthDate: string | null, now: Date): boolean {
  if (birthDate === null) {
    return false;
  }
  const [, month, day] = birthDate.split("-").map(Number);
  const isLeapYear = new Date(now.getFullYear(), 1, 29).getMonth() === 1;
  const shifted = month === 2 && day === 29 && !isLeapYear ? 28 : day;
  return now.getMonth() + 1 === month && now.getDate() === shifted;
}

function birthDateProblem(value: string): ProfileFieldProblem {
  return value.trim() === "" || DATE.test(value.trim()) ? "none" : "invalid";
}

function emailProblem(value: string): ProfileFieldProblem {
  return value.trim() === "" || EMAIL.test(value.trim()) ? "none" : "invalid";
}

/** Mirrors the server: + ( ) / . - and spaces around 5 to 15 digits (E.164). */
function phoneProblem(value: string): ProfileFieldProblem {
  const number = value.trim();
  const digits = number.replace(/\D/g, "").length;
  return number === "" || (PHONE.test(number) && digits >= 5 && digits <= 15)
    ? "none"
    : "invalid";
}

function inputOf(profile: MemberProfileView): Input {
  return {
    nickname: profile.nickname,
    birthDate: profile.birthDate,
    birthPlace: profile.birthPlace,
    vita: profile.vita,
    email: profile.email,
    mobile: profile.mobile,
    phone: profile.phone,
    addresses: profile.addresses,
  };
}

function draftOf(address: MemberAddressView): AddressDraft {
  return {
    label: address.label,
    supplement: address.supplement ?? "",
    street: address.street,
    houseNumber: address.houseNumber ?? "",
    postcode: address.postcode,
    city: address.city,
    region: address.region ?? "",
    country: address.country,
    latitude: address.latitude,
    longitude: address.longitude,
  };
}

function addressOf(address: AddressDraft): MemberAddressView {
  return {
    label: address.label.trim(),
    supplement: optional(address.supplement),
    street: address.street.trim(),
    houseNumber: optional(address.houseNumber),
    postcode: address.postcode.trim(),
    city: address.city.trim(),
    region: optional(address.region),
    country: address.country.trim(),
    latitude: address.latitude,
    longitude: address.longitude,
  };
}

function optional(value: string): string | null {
  return value.trim() === "" ? null : value.trim();
}

function textOf(value: string | null): OptionalText {
  return value === null ? { kind: "empty" } : { kind: "text", text: value };
}
