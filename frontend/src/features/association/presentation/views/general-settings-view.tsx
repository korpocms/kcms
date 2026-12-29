import { Fragment, type ReactElement, type ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { associationMessages } from "../messages/association-messages";

/**
 * Why an address would be refused, if it would: missing although further
 * addresses follow, no origin, the same as an earlier one, a main address
 * without https, or refused by the backend for a reason not checked here.
 */
export type AddressError =
  | "none"
  | "required"
  | "invalid"
  | "duplicate"
  | "needs-https"
  | "refused";

/**
 * A further address in the list editor and why it would be refused.
 */
export type AddressRow = {
  /** Stays with the row while rows above it are removed. */
  readonly key: string;
  readonly value: string;
  readonly error: AddressError;
};

/**
 * A colour theme of the installation.
 */
export type ThemeChoice = keyof Messages["themes"];

/**
 * The form of the general settings.
 */
export type GeneralForm = {
  readonly name: string;
  /** Whether a name is entered; without one, mails name only KCMS. */
  readonly nameState: "set" | "empty";
  readonly nameError: "none" | "invalid";
  readonly theme: ThemeChoice;
  /** The colour themes to choose from. */
  readonly themes: readonly ThemeChoice[];
  readonly mainAddress: string;
  /** Whether a main address is entered; without one, no link mails go out. */
  readonly mainAddressState: "set" | "missing";
  readonly mainAddressError: AddressError;
  readonly furtherAddresses:
    | { readonly kind: "none" }
    | { readonly kind: "listed"; readonly rows: readonly AddressRow[] };
  /**
   * Whether the list leaves out the address this page was opened with,
   * which would lock the user out.
   */
  readonly addressesError:
    | { readonly kind: "none" }
    | { readonly kind: "locks-out"; readonly current: string };
  readonly addAddress: ButtonState;
  readonly notice: "none" | "rejected" | "save-failed";
  readonly saveState: ButtonState;
};

/**
 * What the section of the general settings shows, and the toast of the
 * last save.
 */
export type GeneralSettingsState = {
  readonly content:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly form: GeneralForm };
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved"; readonly key: number };
};

type Messages = (typeof associationMessages)["de-DE"]["general"];

type Props = {
  state: GeneralSettingsState;
  onNameChange: (name: string) => void;
  onThemeChange: (theme: string) => void;
  onMainAddressChange: (address: string) => void;
  onAddressChange: (index: number, address: string) => void;
  onAddAddress: () => void;
  onRemoveAddress: (index: number) => void;
  onSave: () => void;
};

/**
 * The title and description of the general settings section, for the
 * page that places it.
 */
export function useGeneralSettingsIntro(): {
  title: string;
  description: string;
} {
  const messages = useMessages(associationMessages).general;
  return { title: messages.title, description: messages.description };
}

/**
 * The fields of the general settings as a section of the host's settings
 * page: the name of the association, the colour theme, the main address,
 * the list editor of further addresses, and saving.
 */
export function GeneralSettingsView(props: Props): ReactElement {
  const messages = useMessages(associationMessages).general;
  return (
    <TemplateEmbedded
      content={content(props, messages)}
      overlay={null}
      toast={<AtomToast state={toastState(props.state.toast, messages)} />}
    />
  );
}

function content(props: Props, messages: Messages): ReactNode {
  const state = props.state.content;
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "loaded":
      return form(state.form, props, messages);
  }
}

function form(form: GeneralForm, props: Props, messages: Messages): ReactNode {
  return (
    <>
      <MolTextField
        label={messages.name}
        value={form.name}
        hint={nameHint(form.nameState, messages)}
        autoComplete="off"
        error={nameError(form.nameError, messages)}
        onChange={props.onNameChange}
      />
      <MolRadioGroup
        label={messages.theme}
        hint={messages.themeHint}
        options={form.themes.map((theme) => ({
          value: theme,
          label: messages.themes[theme],
          swatch: theme,
        }))}
        value={form.theme}
        onChange={props.onThemeChange}
      />
      {mainAddressNotice(form.mainAddressState, messages)}
      <MolTextField
        label={messages.mainAddress}
        value={form.mainAddress}
        hint={messages.mainAddressHint}
        autoComplete="off"
        error={addressError(form.mainAddressError, messages)}
        onChange={props.onMainAddressChange}
      />
      <AtomText text={messages.furtherAddresses} font="label" element="h3" />
      <AtomText
        text={messages.furtherAddressesDescription}
        font="body-small"
        color="muted"
        element="p"
      />
      {furtherAddresses(form, props, messages)}
      <AtomButton
        label={messages.addAddress}
        appearance="secondary"
        state={form.addAddress}
        onPress={props.onAddAddress}
      />
      {addressesNotice(form.addressesError, messages)}
      {saveNotice(form.notice, messages)}
      <AtomButton
        label={messages.save}
        appearance="primary"
        state={form.saveState}
        onPress={props.onSave}
      />
    </>
  );
}

function nameHint(state: GeneralForm["nameState"], messages: Messages): string {
  switch (state) {
    case "set":
      return messages.nameHint;
    case "empty":
      return messages.nameEmptyHint;
  }
}

function mainAddressNotice(
  state: GeneralForm["mainAddressState"],
  messages: Messages,
): ReactNode {
  switch (state) {
    case "set":
      return null;
    case "missing":
      return <MolNotice tone="info" text={messages.mainAddressMissing} />;
  }
}

function furtherAddresses(
  form: GeneralForm,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (form.furtherAddresses.kind) {
    case "none":
      return (
        <AtomText
          text={messages.furtherAddressesEmpty}
          font="body-small"
          color="muted"
          element="p"
        />
      );
    case "listed":
      return addressRows(form.furtherAddresses.rows, props, messages);
  }
}

function addressRows(
  rows: readonly AddressRow[],
  props: Props,
  messages: Messages,
): ReactNode {
  return rows.map((address, index) => {
    const number = index + 1;
    return (
      <Fragment key={address.key}>
        <MolTextField
          label={messages.furtherAddress(number)}
          value={address.value}
          autoComplete="off"
          error={addressError(address.error, messages)}
          onChange={(value) => props.onAddressChange(index, value)}
        />
        <AtomButton
          label={messages.removeAddress(number)}
          appearance="quiet"
          onPress={() => props.onRemoveAddress(index)}
        />
      </Fragment>
    );
  });
}

function nameError(
  error: GeneralForm["nameError"],
  messages: Messages,
): string | undefined {
  switch (error) {
    case "none":
      return undefined;
    case "invalid":
      return messages.nameInvalid;
  }
}

function addressError(
  error: AddressError,
  messages: Messages,
): string | undefined {
  switch (error) {
    case "none":
      return undefined;
    case "required":
      return messages.mainAddressRequired;
    case "invalid":
      return messages.addressInvalid;
    case "duplicate":
      return messages.addressDuplicate;
    case "needs-https":
      return messages.mainAddressNeedsHttps;
    case "refused":
      return messages.addressRefused;
  }
}

function addressesNotice(
  error: GeneralForm["addressesError"],
  messages: Messages,
): ReactNode {
  switch (error.kind) {
    case "none":
      return null;
    case "locks-out":
      return (
        <MolNotice tone="danger" text={messages.locksOut(error.current)} />
      );
  }
}

function saveNotice(
  notice: GeneralForm["notice"],
  messages: Messages,
): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "rejected":
      return <MolNotice tone="danger" text={messages.rejected} />;
    case "save-failed":
      return <MolNotice tone="danger" text={messages.saveFailed} />;
  }
}

function toastState(
  toast: GeneralSettingsState["toast"],
  messages: Messages,
): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "saved":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.saved,
      };
  }
}
