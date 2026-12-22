<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Access\Domain\PublicApi\LinkMailProblem;
use Kcms\Features\Access\Domain\PublicApi\PasswordLinkPurpose;
use Kcms\Features\Access\Presentation\Api\Models\AccessErrorCode;

/**
 * Maps password links and refused links to the API (ADR 032).
 */
final class PasswordLinkModel
{
    private function __construct() {}

    public static function kind(PasswordLinkPurpose $purpose): string
    {
        return match ($purpose) {
            PasswordLinkPurpose::Activation => 'activation',
            PasswordLinkPurpose::Reset => 'reset',
        };
    }

    /**
     * The code of LinkMailProblem in the spec; the app turns it into text.
     */
    public static function mailProblem(LinkMailProblem $problem): string
    {
        return match ($problem) {
            LinkMailProblem::MainAddressMissing => 'mainAddressMissing',
            LinkMailProblem::MailNotConfigured => 'mailNotConfigured',
            LinkMailProblem::NotDelivered => 'notDelivered',
        };
    }

    /**
     * A time of a link in UTC, as the spec's date-time.
     */
    public static function time(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(new \DateTimeZone('UTC'))->format(\DateTimeInterface::ATOM);
    }

    /**
     * A link was to be mailed, but the instance has no main address.
     */
    public static function mainAddressMissing(): Problem
    {
        return Problem::businessError(AccessErrorCode::MailUnavailable->value, 'The instance has no main address, which links in mails need.');
    }

    /**
     * A link was to be mailed, but no mail server is configured.
     */
    public static function mailNotConfigured(): Problem
    {
        return Problem::businessError(AccessErrorCode::MailUnavailable->value, 'No mail server is configured.');
    }

    public static function invalid(): Problem
    {
        return Problem::businessError(AccessErrorCode::InvalidLink->value, 'The link has expired or was used already.');
    }
}
