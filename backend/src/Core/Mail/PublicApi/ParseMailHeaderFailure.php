<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a global mail header was refused (ADR 031).
 */
enum ParseMailHeaderFailure implements Failure
{
    /** The name is empty, too long, or has characters other than letters, digits, and hyphens. */
    case NameInvalid;

    /** The name is one that the mail module or the mail server sets, such as From or Subject. */
    case NameReserved;

    /** The value is empty, too long, not UTF-8, or contains line breaks or control characters. */
    case ValueInvalid;
}
