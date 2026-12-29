import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/** An image uploaded for the public pages. */
export type WebsiteImage = {
  readonly id: string;
  /** The name of the uploaded file. */
  readonly name: string;
  readonly width: number;
  readonly height: number;
  /** The titles of the pages that show it, published or in their draft. */
  readonly usedBy: readonly string[];
};

export type UploadImageOutcome =
  | { readonly kind: "uploaded"; readonly image: WebsiteImage }
  /** Neither the browser nor the server can read the file as an image. */
  | { readonly kind: "unreadable" }
  | { readonly kind: "tooLarge" }
  /** The server cannot process images. */
  | { readonly kind: "unavailable" }
  | RequestFailure;

export type DeleteImageOutcome =
  | { readonly kind: "deleted" }
  | { readonly kind: "unknownImage" }
  /** Pages show the image, so it stays. */
  | { readonly kind: "inUse" }
  | RequestFailure;
