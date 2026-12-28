import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { useFormat } from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomMarkdown } from "../../../../design-system/atoms/markdown/atom-markdown.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomUploadButton } from "../../../../design-system/atoms/upload-button/atom-upload-button.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import type { IconGlyph } from "../../../../design-system/icons/icon-glyph.ts";
import { MolDateField } from "../../../../design-system/molecules/date-field/mol-date-field.tsx";
import { MolFieldGroup } from "../../../../design-system/molecules/field-group/mol-field-group.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolSearchSelect } from "../../../../design-system/molecules/search-select/mol-search-select.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgEntrySection } from "../../../../design-system/organisms/entry-section/org-entry-section.tsx";
import {
  type LifelineEntry,
  OrgLifeline,
} from "../../../../design-system/organisms/lifeline/org-lifeline.tsx";
import { OrgMarkdownSection } from "../../../../design-system/organisms/markdown-section/org-markdown-section.tsx";
import type { ImageCrop } from "../../../../design-system/atoms/image-crop/atom-image-crop.tsx";
import { MolImageCropper } from "../../../../design-system/molecules/image-cropper/mol-image-cropper.tsx";
import { OrgProfileHeader } from "../../../../design-system/organisms/profile-header/org-profile-header.tsx";
import { TemplateCenteredContent } from "../../../../design-system/templates/centered-content/template-centered-content.tsx";
import { TemplateProfile } from "../../../../design-system/templates/profile/template-profile.tsx";
import { membersMessages } from "../messages/members-messages";
import {
  OrgSearchFilter,
  type SearchFilterFilter,
} from "../../../../design-system/organisms/search-filter/org-search-filter.tsx";

/**
 * A text that may be missing.
 */
export type OptionalText =
  | { readonly kind: "empty" }
  | { readonly kind: "text"; readonly text: string };

/**
 * What a field of a popup lacks after checking: nothing, a value, or the
 * expected form.
 */
export type ProfileFieldProblem = "none" | "missing" | "invalid";

/**
 * Why saving profile data was refused by the server.
 */
export type ProfileRefusal =
  | "unknown-member"
  | "invalid-email"
  | "invalid-phone"
  | "invalid-birth-date"
  | "too-many-addresses"
  | "invalid-address"
  | "too-long";

/**
 * One step of the Werdegang: when, what, and where it comes from. A day
 * is YYYY-MM-DD; a label is already readable, such as a semester.
 */
export type ProfileLifelineEntry = {
  readonly id: string;
  readonly date:
    | { readonly kind: "day"; readonly day: string }
    | { readonly kind: "label"; readonly text: string };
  readonly title: string;
  readonly detail: OptionalText;
  readonly source:
    | { readonly kind: "status" }
    | { readonly kind: "named"; readonly text: string };
  readonly glyph: "first-status" | "status" | "charge" | "office" | "leib";
  readonly isCurrent: boolean;
  readonly isDischarged: boolean;
  /** The page of the semester the step falls in, such as its Chargen. */
  readonly href?: string;
};

/**
 * A category of the Werdegang the filter can hide: the statuses, or a
 * source such as Chargen or Bierfamilie.
 */
export type ProfileFilterCategory = {
  readonly id: string;
  readonly label:
    | { readonly kind: "status" }
    | { readonly kind: "named"; readonly text: string };
  readonly isShown: boolean;
};

/**
 * One address of the addresses popup as typed, with what its required
 * fields lack.
 */
export type ProfileAddressForm = {
  /** The label, or the address's number while the label is empty. */
  readonly title:
    | { readonly kind: "label"; readonly text: string }
    | { readonly kind: "number"; readonly number: number };
  readonly label: string;
  readonly supplement: string;
  readonly street: string;
  readonly houseNumber: string;
  readonly postcode: string;
  readonly city: string;
  readonly region: string;
  readonly country: string;
  readonly labelProblem: ProfileFieldProblem;
  readonly streetProblem: ProfileFieldProblem;
  readonly postcodeProblem: ProfileFieldProblem;
  readonly cityProblem: ProfileFieldProblem;
  readonly countryProblem: ProfileFieldProblem;
};

/**
 * The field of an address the addresses popup changes.
 */
export type ProfileAddressField =
  | "label"
  | "supplement"
  | "street"
  | "houseNumber"
  | "postcode"
  | "city"
  | "region"
  | "country";

/**
 * The side panel that is open, with what was typed so far.
 */
export type ProfileDialog =
  | { readonly kind: "none" }
  | {
      readonly kind: "personal";
      readonly nickname: string;
      readonly birthDate: string;
      readonly birthPlace: string;
      readonly birthDateProblem: ProfileFieldProblem;
    }
  | {
      readonly kind: "contact";
      readonly email: string;
      readonly mobile: string;
      readonly phone: string;
      readonly emailProblem: ProfileFieldProblem;
      readonly mobileProblem: ProfileFieldProblem;
      readonly phoneProblem: ProfileFieldProblem;
    }
  | { readonly kind: "vita"; readonly vita: string }
  | {
      readonly kind: "addresses";
      readonly addresses: readonly ProfileAddressForm[];
      readonly canAdd: boolean;
    }
  | {
      readonly kind: "photo";
      readonly hasPhoto: boolean;
      readonly step: ProfilePhotoStep;
    };

/**
 * Where changing the photo stands: choosing one, or cutting the square
 * from the chosen photo before it is saved.
 */
export type ProfilePhotoStep =
  | { readonly kind: "choose" }
  | {
      readonly kind: "crop";
      readonly src: string;
      readonly width: number;
      readonly height: number;
      readonly crop: ImageCrop;
    };

/**
 * A change that went wrong, shown in the open side panel.
 */
export type ProfileNotice =
  | { readonly kind: "none" }
  | { readonly kind: "refused"; readonly reason: ProfileRefusal }
  | { readonly kind: "failed" }
  | { readonly kind: "photo-unsupported" }
  | { readonly kind: "photo-too-large" };

/**
 * The profile page of a member as shown. lifeline holds only the steps
 * the filter shows.
 */
export type LoadedProfile = {
  readonly kind: "loaded";
  readonly name: string;
  readonly nickname: OptionalText;
  /** The square cut of the photo as a data URL. */
  readonly picture: OptionalText;
  /** The original photo as a data URL. */
  readonly originalPicture: OptionalText;
  readonly badges: readonly {
    readonly label: string;
    readonly tone: "primary" | "success";
  }[];
  /** Whether today is the member's birthday. */
  readonly birthday: "today" | "none";
  readonly email: OptionalText;
  readonly mobile: OptionalText;
  readonly phone: OptionalText;
  readonly canEdit: boolean;
  readonly isAdministrator: boolean;
  readonly vita: string;
  readonly birthDate:
    | { readonly kind: "empty" }
    | { readonly kind: "day"; readonly day: string };
  readonly birthPlace: OptionalText;
  readonly addresses: readonly {
    readonly label: string;
    readonly lines: readonly {
      readonly part: "supplement" | "street" | "place" | "region" | "country";
      readonly value: string;
    }[];
  }[];
  readonly lifeline: readonly ProfileLifelineEntry[];
  readonly filter: readonly ProfileFilterCategory[];
  readonly dialog: ProfileDialog;
  readonly notice: ProfileNotice;
  readonly busy: ButtonState;
};

/**
 * What the profile page shows: loading, failed, no member linked to the
 * caller's account, no such member, or the member's profile.
 */
export type ProfileState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "no-own-member" }
  /** No such member, or one the caller may not see. */
  | { readonly kind: "not-found" }
  | LoadedProfile;

/** Whether a profile leads back to the people, and how. */
export type ProfileBack =
  | { readonly kind: "none" }
  | { readonly kind: "people"; readonly onPress: () => void };

type Messages = (typeof membersMessages)["de-DE"];

type Format = ReturnType<typeof useFormat>;

type Props = {
  state: ProfileState;
  sections: ReactNode;
  /**
   * The back button to the people of the association, or none, such as
   * on the caller's own profile or in a panel.
   */
  back: ProfileBack;
  /** Shares the member as a contact card. */
  onShare: () => void;
  onEdit: (dialog: Exclude<ProfileDialog["kind"], "none">) => void;
  onDialogClose: () => void;
  onDialogSubmit: () => void;
  onPersonalChange: (
    field: "nickname" | "birthDate" | "birthPlace",
    value: string,
  ) => void;
  onContactChange: (field: "email" | "mobile" | "phone", value: string) => void;
  onVitaChange: (vita: string) => void;
  onAddressChange: (
    index: number,
    field: ProfileAddressField,
    value: string,
  ) => void;
  onAddAddress: () => void;
  onRemoveAddress: (index: number) => void;
  onPhotoSelect: (file: File) => void;
  onCropChange: (crop: ImageCrop) => void;
  /** The photo is about to be shown large, so its original is needed. */
  onPhotoView: () => void;
  onRemovePhoto: () => void;
  /** The categories of the Werdegang to hide. */
  onFilterChange: (hiddenIds: readonly string[]) => void;
  onFilterReset: () => void;
};

/**
 * A member's profile: a header with the photo, name, offices, and ways
 * to get in touch, the Vita, the personal data, contact data and
 * addresses, the Werdegang, and then the sections of other features,
 * which the page never looks into. Each section is edited in its own side
 * panel.
 */
export function ProfileView(props: Props): ReactElement {
  const messages = useMessages(membersMessages);
  const format = useFormat();
  const state = props.state;
  switch (state.kind) {
    case "loading":
      return (
        <TemplateProfile
          header={{
            title: messages.common.loading,
            back: back(props, messages.profile),
          }}
          sections={
            <AtomSkeleton shape="block" label={messages.common.loading} />
          }
        />
      );
    case "failed":
      return (
        <TemplateProfile
          header={{
            title: messages.profile.title,
            back: back(props, messages.profile),
          }}
          sections={
            <MolNotice tone="danger" text={messages.common.loadFailed} />
          }
        />
      );
    case "no-own-member":
      return (
        <TemplateProfile
          header={{
            title: messages.profile.title,
            back: back(props, messages.profile),
          }}
          sections={
            <OrgEmptyState
              glyph={glyphs.info}
              title={messages.profile.notLinkedTitle}
              message={messages.profile.notLinkedMessage}
            />
          }
        />
      );
    case "not-found":
      return (
        <TemplateCenteredContent
          content={
            <OrgEmptyState
              glyph={glyphs.info}
              title={messages.profile.notFoundTitle}
              message={messages.profile.notFoundMessage}
              action={back(props, messages.profile)}
            />
          }
        />
      );
    case "loaded":
      return (
        <TemplateProfile
          header={{ title: state.name, back: back(props, messages.profile) }}
          person={person(state, props, messages.profile)}
          sections={
            <>
              <OrgMarkdownSection
                title={messages.profile.vita}
                markdown={state.vita}
                emptyText={messages.profile.vitaEmpty}
                action={editAction(state.canEdit, messages.profile, () =>
                  props.onEdit("vita"),
                )}
              />
              <OrgDataSection
                title={messages.profile.personal}
                rows={[
                  {
                    label: messages.profile.nickname,
                    value: text(state.nickname, messages.profile),
                  },
                  {
                    label: messages.profile.birthDate,
                    value: birthDate(state.birthDate, messages.profile, format),
                  },
                  {
                    label: messages.profile.birthPlace,
                    value: text(state.birthPlace, messages.profile),
                  },
                ]}
                action={editAction(state.canEdit, messages.profile, () =>
                  props.onEdit("personal"),
                )}
              />
              <OrgDataSection
                title={messages.profile.contact}
                rows={[
                  {
                    label: messages.profile.email,
                    value: text(state.email, messages.profile),
                  },
                  {
                    label: messages.profile.mobile,
                    value: text(state.mobile, messages.profile),
                  },
                  {
                    label: messages.profile.phone,
                    value: text(state.phone, messages.profile),
                  },
                ]}
                action={editAction(state.canEdit, messages.profile, () =>
                  props.onEdit("contact"),
                )}
              />
              <OrgEntrySection
                title={messages.profile.addresses}
                emptyText={messages.profile.addressesEmpty}
                entries={state.addresses.map((address) => ({
                  id: address.label,
                  title: address.label,
                  details: address.lines.map((line) => ({
                    label: addressPart(line.part, messages.profile),
                    value: line.value,
                  })),
                }))}
                action={editAction(state.canEdit, messages.profile, () =>
                  props.onEdit("addresses"),
                )}
              />
              <OrgLifeline
                title={messages.profile.werdegang}
                emptyText={messages.profile.werdegangEmpty}
                entries={state.lifeline.map((entry) =>
                  lifelineEntry(entry, messages, format),
                )}
                filter={
                  <OrgSearchFilter
                    filter={werdegangFilter(state, props, messages)}
                  />
                }
              />
              {props.sections}
              {dialog(state, props, messages.profile)}
            </>
          }
        />
      );
  }
}

type ProfileMessages = Messages["profile"];

function werdegangFilter(
  state: LoadedProfile,
  props: Props,
  all: Messages,
): SearchFilterFilter {
  const messages = all.profile;
  const everyId = state.filter.map((category) => category.id);
  return {
    tagLabels: all.search.filter.tagLabels,
    label: messages.filter,
    only: messages.onlyFilter,
    selectAll: messages.selectAll,
    sections: [
      {
        kind: "multi",
        id: "categories",
        title: messages.show,
        selectedIds: state.filter
          .filter((category) => category.isShown)
          .map((category) => category.id),
        defaultIds: everyId,
        options: state.filter.map((category) => ({
          id: category.id,
          label: categoryLabel(category.label, messages),
        })),
        onChange: (ids) =>
          props.onFilterChange(everyId.filter((id) => !ids.includes(id))),
      },
    ],
    reset: { label: messages.resetFilter, onReset: props.onFilterReset },
  };
}

function person(
  state: LoadedProfile,
  props: Props,
  messages: ProfileMessages,
): ReactNode {
  return (
    <OrgProfileHeader
      name={state.name}
      nickname={optional(state.nickname)}
      pictureUrl={optional(state.picture)}
      pictureViewer={{
        src: optional(state.originalPicture),
        onOpen: props.onPhotoView,
        openLabel: messages.showPhoto,
        closeLabel: messages.closePhoto,
      }}
      badges={[
        ...state.badges,
        ...administratorBadge(state.isAdministrator, messages),
        ...birthdayBadge(state.birthday, messages),
      ]}
      pictureAction={photoAction(state.canEdit, messages, () =>
        props.onEdit("photo"),
      )}
      shareAction={{ label: messages.share, onPress: props.onShare }}
    />
  );
}

function back(
  props: Props,
  messages: ProfileMessages,
): { label: string; onPress: () => void } | undefined {
  switch (props.back.kind) {
    case "none":
      return undefined;
    case "people":
      return { label: messages.back, onPress: props.back.onPress };
  }
}

function photoAction(
  canEdit: boolean,
  messages: ProfileMessages,
  onPress: () => void,
): { label: string; onPress: () => void } | undefined {
  switch (canEdit) {
    case true:
      return { label: messages.changePhoto, onPress };
    case false:
      return undefined;
  }
}

function dialog(
  state: LoadedProfile,
  props: Props,
  messages: ProfileMessages,
): ReactNode {
  const current = state.dialog;
  const common = {
    isOpen: true,
    presentation: "side-panel" as const,
    submitLabel: messages.save,
    cancelLabel: messages.cancel,
    submitState: state.busy,
    notice: notice(state.notice, messages),
    onSubmit: props.onDialogSubmit,
    onClose: props.onDialogClose,
  };
  switch (current.kind) {
    case "none":
      return null;
    case "personal":
      return (
        <OrgEditDialog
          {...common}
          title={messages.personalTitle}
          fields={
            <>
              <MolTextField
                label={messages.nickname}
                value={current.nickname}
                onChange={(value) => props.onPersonalChange("nickname", value)}
              />
              <MolDateField
                label={messages.birthDate}
                value={current.birthDate}
                onChange={(value) => props.onPersonalChange("birthDate", value)}
                error={problem(current.birthDateProblem, messages)}
              />
              <MolTextField
                label={messages.birthPlace}
                value={current.birthPlace}
                onChange={(value) =>
                  props.onPersonalChange("birthPlace", value)
                }
              />
            </>
          }
        />
      );
    case "contact":
      return (
        <OrgEditDialog
          {...common}
          title={messages.contactTitle}
          fields={
            <>
              <MolTextField
                label={messages.email}
                type="email"
                autoComplete="email"
                value={current.email}
                onChange={(value) => props.onContactChange("email", value)}
                error={contactError(
                  current.emailProblem,
                  messages.refused["invalid-email"],
                  messages,
                )}
              />
              <MolTextField
                label={messages.mobile}
                type="tel"
                autoComplete="tel"
                value={current.mobile}
                onChange={(value) => props.onContactChange("mobile", value)}
                error={contactError(
                  current.mobileProblem,
                  messages.refused["invalid-phone"],
                  messages,
                )}
              />
              <MolTextField
                label={messages.phone}
                type="tel"
                autoComplete="tel"
                value={current.phone}
                onChange={(value) => props.onContactChange("phone", value)}
                error={contactError(
                  current.phoneProblem,
                  messages.refused["invalid-phone"],
                  messages,
                )}
              />
            </>
          }
        />
      );
    case "vita":
      return (
        <OrgEditDialog
          {...common}
          title={messages.vitaTitle}
          fields={
            <>
              <MolTextField
                label={messages.vitaLabel}
                hint={messages.vitaHint}
                isMultiline={true}
                value={current.vita}
                onChange={props.onVitaChange}
              />
              <AtomText text={messages.vitaPreview} font="label" element="h3" />
              <AtomMarkdown markdown={current.vita} />
            </>
          }
        />
      );
    case "addresses":
      return (
        <OrgEditDialog
          {...common}
          title={messages.addressesTitle}
          fields={
            <>
              {current.addresses.map((address, index) => (
                <MolFieldGroup
                  // biome-ignore lint/suspicious/noArrayIndexKey: addresses are identified by their slot.
                  key={index}
                  title={addressTitle(address.title, messages)}
                  removeAction={{
                    label: messages.removeAddress(
                      addressTitle(address.title, messages),
                    ),
                    onPress: () => props.onRemoveAddress(index),
                  }}
                  fields={addressFields(address, index, props, messages)}
                />
              ))}
              {addAddress(
                current.canAdd,
                current.addresses.length,
                props,
                messages,
              )}
            </>
          }
        />
      );
    case "photo":
      return photoDialog(
        current.hasPhoto,
        current.step,
        common,
        props,
        messages,
      );
  }
}

function photoDialog(
  hasPhoto: boolean,
  step: ProfilePhotoStep,
  common: Omit<Parameters<typeof OrgEditDialog>[0], "title" | "fields">,
  props: Props,
  messages: ProfileMessages,
): ReactNode {
  const choose = (label: string): ReactNode => (
    <AtomUploadButton
      label={label}
      accept="images"
      onSelect={(files) => {
        // The picker offers one photo; a second one is ignored.
        for (const file of files.slice(0, 1)) {
          props.onPhotoSelect(file);
        }
      }}
    />
  );
  switch (step.kind) {
    case "choose":
      return (
        <OrgEditDialog
          {...common}
          title={messages.photoTitle}
          description={messages.photoHint}
          submitLabel={messages.cancel}
          fields={
            <>
              {choose(messages.choosePhoto)}
              {removePhoto(hasPhoto, props, messages)}
            </>
          }
        />
      );
    case "crop":
      return (
        <OrgEditDialog
          {...common}
          title={messages.photoTitle}
          description={messages.cropHint}
          fields={
            <>
              <MolImageCropper
                src={step.src}
                alt={messages.chosenPhoto}
                width={step.width}
                height={step.height}
                crop={step.crop}
                hint={messages.cropKeys}
                cropLabel={messages.cropFrame}
                zoomLabel={messages.cropZoom}
                zoomOutLabel={messages.cropZoomOut}
                zoomInLabel={messages.cropZoomIn}
                onCropChange={props.onCropChange}
              />
              {choose(messages.chooseOtherPhoto)}
              {removePhoto(hasPhoto, props, messages)}
            </>
          }
        />
      );
  }
}

function addressFields(
  address: ProfileAddressForm,
  index: number,
  props: Props,
  messages: ProfileMessages,
): ReactNode {
  const change = (field: ProfileAddressField) => (value: string) =>
    props.onAddressChange(index, field, value);
  return (
    <>
      <MolTextField
        label={messages.addressLabel}
        value={address.label}
        suggestions={messages.addressLabelSuggestions}
        isRequired={true}
        onChange={change("label")}
        error={problem(address.labelProblem, messages)}
      />
      <MolTextField
        label={messages.supplement}
        hint={messages.supplementHint}
        value={address.supplement}
        onChange={change("supplement")}
      />
      <MolTextField
        label={messages.street}
        value={address.street}
        isRequired={true}
        onChange={change("street")}
        error={problem(address.streetProblem, messages)}
      />
      <MolTextField
        label={messages.houseNumber}
        value={address.houseNumber}
        onChange={change("houseNumber")}
      />
      <MolTextField
        label={messages.postcode}
        value={address.postcode}
        isRequired={true}
        onChange={change("postcode")}
        error={problem(address.postcodeProblem, messages)}
      />
      <MolTextField
        label={messages.city}
        value={address.city}
        isRequired={true}
        onChange={change("city")}
        error={problem(address.cityProblem, messages)}
      />
      <MolTextField
        label={messages.region}
        value={address.region}
        onChange={change("region")}
      />
      <MolSearchSelect
        label={messages.country}
        options={messages.countries}
        value={address.country}
        isRequired={true}
        onChange={change("country")}
        error={problem(address.countryProblem, messages)}
      />
    </>
  );
}

function addAddress(
  canAdd: boolean,
  count: number,
  props: Props,
  messages: ProfileMessages,
): ReactNode {
  switch (canAdd) {
    case true:
      return (
        <>
          <AtomButton
            label={messages.addAddress}
            appearance="secondary"
            onPress={props.onAddAddress}
          />
          <AtomText
            text={messages.addressCount(count)}
            font="body-small"
            color="muted"
          />
        </>
      );
    case false:
      return (
        <>
          <AtomButton
            label={messages.addAddress}
            appearance="secondary"
            state="disabled"
            isFocusableWhenDisabled={true}
          />
          <AtomText
            text={messages.addressLimit}
            font="body-small"
            color="muted"
          />
        </>
      );
  }
}

function removePhoto(
  hasPhoto: boolean,
  props: Props,
  messages: ProfileMessages,
): ReactNode {
  switch (hasPhoto) {
    case true:
      return (
        <AtomButton
          label={messages.removePhoto}
          appearance="danger"
          onPress={props.onRemovePhoto}
        />
      );
    case false:
      return null;
  }
}

function addressTitle(
  title: ProfileAddressForm["title"],
  messages: ProfileMessages,
): string {
  switch (title.kind) {
    case "label":
      return title.text;
    case "number":
      return messages.addressNumber(title.number);
  }
}

function addressPart(
  part: LoadedProfile["addresses"][number]["lines"][number]["part"],
  messages: ProfileMessages,
): string {
  switch (part) {
    case "supplement":
      return messages.supplement;
    case "street":
      return messages.street;
    case "place":
      return messages.city;
    case "region":
      return messages.region;
    case "country":
      return messages.country;
  }
}

function notice(notice: ProfileNotice, messages: ProfileMessages): ReactNode {
  switch (notice.kind) {
    case "none":
      return undefined;
    case "refused":
      return <MolNotice tone="danger" text={messages.refused[notice.reason]} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
    case "photo-unsupported":
      return <MolNotice tone="danger" text={messages.photoUnsupported} />;
    case "photo-too-large":
      return <MolNotice tone="danger" text={messages.photoTooLarge} />;
  }
}

function problem(
  value: ProfileFieldProblem,
  messages: ProfileMessages,
): string | undefined {
  switch (value) {
    case "none":
      return undefined;
    case "missing":
      return messages.fieldMissing;
    case "invalid":
      return messages.fieldInvalid;
  }
}

function contactError(
  value: ProfileFieldProblem,
  text: string,
  messages: ProfileMessages,
): string | undefined {
  switch (value) {
    case "invalid":
      return text;
    case "none":
    case "missing":
      return problem(value, messages);
  }
}

function editAction(
  canEdit: boolean,
  messages: ProfileMessages,
  onPress: () => void,
): { label: string; onPress: () => void } | undefined {
  switch (canEdit) {
    case true:
      return { label: messages.edit, onPress };
    case false:
      return undefined;
  }
}

function optional(value: OptionalText): string | undefined {
  switch (value.kind) {
    case "empty":
      return undefined;
    case "text":
      return value.text;
  }
}

function text(value: OptionalText, messages: ProfileMessages): string {
  switch (value.kind) {
    case "empty":
      return messages.emptyValue;
    case "text":
      return value.text;
  }
}

function administratorBadge(
  isAdministrator: boolean,
  messages: ProfileMessages,
): readonly { readonly label: string; readonly tone: "primary" }[] {
  switch (isAdministrator) {
    case false:
      return [];
    case true:
      return [{ label: messages.administrator, tone: "primary" }];
  }
}

function birthdayBadge(
  birthday: LoadedProfile["birthday"],
  messages: ProfileMessages,
): readonly { readonly label: string; readonly tone: "warning" }[] {
  switch (birthday) {
    case "none":
      return [];
    case "today":
      return [{ label: messages.birthdayToday, tone: "warning" }];
  }
}

function birthDate(
  value: LoadedProfile["birthDate"],
  messages: ProfileMessages,
  format: Format,
): string {
  switch (value.kind) {
    case "empty":
      return messages.emptyValue;
    case "day":
      return format.date(day(value.day), "long");
  }
}

function lifelineEntry(
  entry: ProfileLifelineEntry,
  messages: Messages,
  format: Format,
): LifelineEntry {
  return {
    id: entry.id,
    date: dateText(entry.date, format),
    title: entry.title,
    dateHref: entry.href,
    detail: optional(entry.detail),
    source: categoryLabel(entry.source, messages.profile),
    glyph: glyphOf(entry.glyph),
    tone: toneOf(entry.glyph),
    currentLabel: current(entry.isCurrent, messages.profile),
    noteLabel: discharged(entry.isDischarged, messages.profile),
  };
}

function dateText(date: ProfileLifelineEntry["date"], format: Format): string {
  switch (date.kind) {
    case "day":
      return format.date(day(date.day), "long");
    case "label":
      return date.text;
  }
}

function categoryLabel(
  label: ProfileFilterCategory["label"],
  messages: ProfileMessages,
): string {
  switch (label.kind) {
    case "status":
      return messages.sourceStatus;
    case "named":
      return label.text;
  }
}

function current(
  isCurrent: boolean,
  messages: ProfileMessages,
): string | undefined {
  switch (isCurrent) {
    case true:
      return messages.current;
    case false:
      return undefined;
  }
}

function discharged(
  isDischarged: boolean,
  messages: ProfileMessages,
): string | undefined {
  switch (isDischarged) {
    case true:
      return messages.discharged;
    case false:
      return undefined;
  }
}

function glyphOf(glyph: ProfileLifelineEntry["glyph"]): IconGlyph {
  switch (glyph) {
    case "first-status":
      return glyphs.userPlus;
    case "status":
      return glyphs.shieldCheck;
    case "charge":
      return glyphs.star;
    case "office":
      return glyphs.briefcase;
    case "leib":
      return glyphs.link;
  }
}

function toneOf(
  glyph: ProfileLifelineEntry["glyph"],
): "primary" | "success" | "neutral" {
  switch (glyph) {
    case "first-status":
    case "status":
      return "primary";
    case "charge":
    case "office":
      return "success";
    case "leib":
      return "neutral";
  }
}

function day(date: string): Date {
  return new Date(`${date}T00:00`);
}
