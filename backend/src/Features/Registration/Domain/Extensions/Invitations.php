<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

/**
 * Invites the account of an accepted request: mails it the link with
 * which it sets its first password (ADR 030). The implementation lends
 * the caller only what sending needs, so whether the outcome carries the
 * link follows the caller's own permissions.
 */
interface Invitations
{
    /**
     * Sends the account a new activation link. A mail that is not sent is
     * an outcome, not a failure; a failure means no link was issued.
     */
    #[\NoDiscard]
    public function invite(string $accountId): Invitation|InviteFailure;

    /**
     * Whether invitations can be mailed now, and if not, why.
     */
    #[\NoDiscard]
    public function availability(): AvailabilityFailure|MailAvailability;
}
