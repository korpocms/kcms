<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

/**
 * Whether accepting a request mails its account the invitation, and if
 * not, why.
 */
final readonly class InvitationMail
{
    /**
     * @param null|InvitationProblem $problem null while invitations can be mailed; only MainAddressMissing or MailNotConfigured
     */
    public function __construct(public ?InvitationProblem $problem) {}
}
