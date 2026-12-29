<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * Which control the editor shows for a field and which values it takes.
 */
enum FieldKind
{
    /** One line of plain text. */
    case Text;

    /** Several paragraphs in the Markdown subset of MarkdownRenderer. */
    case RichText;

    /** A whole number within the bounds of the field. */
    case Number;

    /** An uploaded image with an alternative text. */
    case Image;

    /** One of a few options. */
    case Choice;

    /** A label and a page of the website or another address. */
    case Link;

    /** Entries that repeat the same fields. */
    case List;
}
