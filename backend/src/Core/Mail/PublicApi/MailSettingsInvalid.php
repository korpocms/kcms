<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * A value of the mail settings that was refused.
 */
enum MailSettingsInvalid implements ParseMailSettingsFailure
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

    /** The batch size lies outside 1 to MailSettings::MAX_BATCH_SIZE. */
    case BatchSizeInvalid;
}
