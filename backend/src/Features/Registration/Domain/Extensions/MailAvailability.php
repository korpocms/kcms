<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

/**
 * Whether invitations can be mailed now, and if not, why.
 */
final readonly class MailAvailability
{
    /**
     * @param null|InvitationProblem $problem null while invitations can be mailed; never NotDelivered
     */
    public function __construct(public ?InvitationProblem $problem) {}
}
