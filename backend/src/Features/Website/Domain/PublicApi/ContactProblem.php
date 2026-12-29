<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Features\Website\Domain\Model\ContactMessageProblem;

/**
 * What is wrong with a value of the contact form.
 */
enum ContactProblem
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

    public static function of(ContactMessageProblem $problem): self
    {
        return match ($problem) {
            ContactMessageProblem::NameMissing => self::NameMissing,
            ContactMessageProblem::NameInvalid => self::NameInvalid,
            ContactMessageProblem::EmailMissing => self::EmailMissing,
            ContactMessageProblem::EmailInvalid => self::EmailInvalid,
            ContactMessageProblem::PhoneInvalid => self::PhoneInvalid,
            ContactMessageProblem::MessageMissing => self::MessageMissing,
            ContactMessageProblem::MessageTooLong => self::MessageTooLong,
            ContactMessageProblem::MessageInvalid => self::MessageInvalid,
        };
    }
}
