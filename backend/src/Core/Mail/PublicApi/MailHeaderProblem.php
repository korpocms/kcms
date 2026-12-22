<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * Why a header in the list of global mail headers was refused (ADR 031):
 * the header itself, or its place in the list.
 */
enum MailHeaderProblem
{
    /** The name is empty, too long, or has characters other than letters, digits, and hyphens. */
    case NameInvalid;

    /** The name is one that the mail module or the mail server sets, such as From or Subject. */
    case NameReserved;

    /** The value is empty, too long, not UTF-8, or contains line breaks or control characters. */
    case ValueInvalid;

    /** There are more headers than allowed. */
    case TooMany;

    /** An earlier header has the same name. */
    case Duplicate;
}
