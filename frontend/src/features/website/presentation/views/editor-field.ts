/** Why the value of a field cannot be saved. */
export type FieldError =
  | "none"
  | "required"
  | "too-long"
  | "out-of-range"
  | "refused"
  | "alt-missing"
  | "label-missing"
  | "target-missing"
  | "address-invalid"
  | "too-few"
  | "too-many";

/** Where a link leads. */
export type EditorLinkTarget =
  | { readonly kind: "none" }
  | { readonly kind: "page"; readonly pageId: string | null }
  | { readonly kind: "address"; readonly url: string };

/**
 * What a control hands back: the new value of its field, or, for a list,
 * what happens to its entries. Controls of several kinds may share one.
 */
export type EditorChange =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "number"; readonly number: number | null }
  | { readonly kind: "choice"; readonly choice: string }
  | EditorImage
  | EditorLink
  | { readonly kind: "list"; readonly entries: EntriesChange };

export type EntriesChange =
  | { readonly kind: "add" }
  | { readonly kind: "move"; readonly id: string; readonly toIndex: number }
  | { readonly kind: "remove"; readonly id: string }
  | {
      readonly kind: "change";
      readonly id: string;
      readonly field: string;
      readonly change: EditorChange;
    };

export type EditorImage = {
  readonly kind: "image";
  readonly imageId: string | null;
  readonly alt: string;
  readonly isDecorative: boolean;
};

export type EditorLink = {
  readonly kind: "link";
  readonly label: string;
  readonly target: EditorLinkTarget;
};

/** A page that a link can lead to; the name is different for each. */
export type LinkPage = { readonly id: string; readonly name: string };

/** What the controls of a page need besides their field. */
export type FieldResources = {
  readonly pages: readonly LinkPage[];
  /** Opens the image picker, which hands over the chosen image. */
  readonly onPickImage: (choose: (imageId: string) => void) => void;
};

type TextControl<Kind extends string> = {
  readonly kind: Kind;
  readonly text: string;
  readonly maxLength: number | null;
};

export type NumberControl = {
  readonly kind: "number";
  /** Null while the input is empty. */
  readonly number: number | null;
  readonly minimum: number | null;
  readonly maximum: number | null;
};

/** One of several options, whose labels are different for each. */
export type ChoiceControl = {
  readonly kind: "choice";
  readonly choice: string;
  /** Few options are all in view; many, such as icons, open from a select. */
  readonly appearance: "radios" | "select";
  readonly options: readonly {
    readonly value: string;
    readonly label: string;
  }[];
};

/**
 * A field of a block with its value and what is wrong with it. The kind
 * decides the control, so a new kind is a new member here and an arm in
 * BlockField.
 */
export type EditorField = {
  readonly name: string;
  readonly label: string;
  readonly isRequired: boolean;
  readonly error: FieldError;
  readonly control:
    | TextControl<"text">
    | TextControl<"richText">
    | NumberControl
    | ChoiceControl
    | ImageControl
    | LinkControl
    | ListControl;
};

/** An image with its preview; maxLength is that of the alternative text. */
export type ImageControl = EditorImage & {
  readonly preview:
    | { readonly kind: "none" }
    | {
        readonly kind: "described" | "decorative";
        readonly src: string;
      };
  readonly maxLength: number;
};

/** A link with the kinds of targets it offers; maxLength is that of the label. */
export type LinkControl = EditorLink & {
  readonly targets: readonly EditorLinkTarget["kind"][];
  readonly maxLength: number;
};

export type ListControl = {
  readonly kind: "list";
  readonly entryLabel: string;
  readonly minEntries: number;
  readonly maxEntries: number;
  readonly addState: "enabled" | "disabled";
  readonly entries: readonly {
    readonly id: string;
    readonly fields: readonly EditorField[];
  }[];
};
