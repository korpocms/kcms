<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * What is wrong with a value of the contact form.
 */
enum ContactMessageProblem
{
    case NameMissing;

    /** The name is too long or has control characters. */
    case NameInvalid;

    case EmailMissing;
    case EmailInvalid;

    /** The phone number is too long or has control characters. */
    case PhoneInvalid;

    case MessageMissing;
    case MessageTooLong;

    /** The message has control characters other than tabs and line breaks. */
    case MessageInvalid;
}
