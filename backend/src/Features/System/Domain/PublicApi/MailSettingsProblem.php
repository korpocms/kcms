<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * Why mail settings were refused (ADR 031).
 */
enum MailSettingsProblem
{
    /** The host is no host name or IP address. */
    case HostInvalid;

    /** The port lies outside 1 to 65535. */
    case PortInvalid;

    /** The user name contains control characters. */
    case UsernameInvalid;

    /** The password contains control characters. */
    case PasswordInvalid;

    /** The sender address is no e-mail address. */
    case SenderAddressInvalid;

    /** The batch size lies outside 1 to 500. */
    case BatchSizeInvalid;

    /** A header name is empty, too long, or has characters other than letters, digits, and hyphens. */
    case HeaderNameInvalid;

    /** A header name is one the mail module or the mail server sets, such as From. */
    case HeaderNameReserved;

    /** A header value is empty, too long, or contains line breaks or control characters. */
    case HeaderValueInvalid;

    /** An earlier header has the same name. */
    case HeaderDuplicate;

    /** There are more headers than allowed. */
    case TooManyHeaders;
}
