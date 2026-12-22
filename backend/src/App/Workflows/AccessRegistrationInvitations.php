<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Access\Domain\PublicApi\InvitationOutcome;
use Kcms\Features\Access\Domain\PublicApi\InvitationStatus as AccessInvitationStatus;
use Kcms\Features\Access\Domain\PublicApi\LinkMailAvailability;
use Kcms\Features\Access\Domain\PublicApi\LinkMailAvailabilityFailure;
use Kcms\Features\Access\Domain\PublicApi\LinkMailProblem;
use Kcms\Features\Access\Domain\PublicApi\SendInvitationDenied;
use Kcms\Features\Access\Domain\PublicApi\SendInvitationFailure;
use Kcms\Features\Access\Domain\PublicApi\SendInvitationRefused;
use Kcms\Features\Registration\Domain\Extensions\AvailabilityFailure;
use Kcms\Features\Registration\Domain\Extensions\Invitation;
use Kcms\Features\Registration\Domain\Extensions\InvitationProblem;
use Kcms\Features\Registration\Domain\Extensions\Invitations;
use Kcms\Features\Registration\Domain\Extensions\InvitationStatus;
use Kcms\Features\Registration\Domain\Extensions\InviteFailure;
use Kcms\Features\Registration\Domain\Extensions\MailAvailability;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationPermission;
use Psr\Log\LoggerInterface;

/**
 * Invites the account of an accepted registration request through the
 * Access feature. Accepting a request includes inviting its account, so
 * the caller who may handle requests is lent access.users.manage for it,
 * and nothing else (ADR 027). A delegation adds to the caller's own
 * permissions, so the invitation carries its link only for a caller who
 * holds access.passwordLinks.issue already: Access decides that, and a
 * delegation never lends it (ADR 030).
 */
final readonly class AccessRegistrationInvitations implements Invitations
{
    public function __construct(
        private AccessFacade $access,
        private Security $security,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function invite(string $accountId): Invitation|InviteFailure
    {
        $outcome = $this->security->delegate(RegistrationPermission::Manage, [AccessPermission::ManageUsers], fn (): InvitationOutcome|SendInvitationFailure => $this->access->sendInvitation($accountId));
        if ($outcome instanceof DelegateFailure || $outcome instanceof SendInvitationFailure) {
            $this->logger->warning('Inviting the account of an accepted request failed', ['user' => $accountId, 'failure' => $outcome]);

            return match (true) {
                $outcome instanceof DelegateFailure, $outcome instanceof SendInvitationDenied => InviteFailure::Denied,
                $outcome instanceof SendInvitationRefused => InviteFailure::Failed,
            };
        }

        return new Invitation(
            match ($outcome->status) {
                AccessInvitationStatus::Sent => InvitationStatus::Sent,
                AccessInvitationStatus::Failed => InvitationStatus::Failed,
                AccessInvitationStatus::Unavailable => InvitationStatus::Unavailable,
            },
            null === $outcome->problem ? null : self::problem($outcome->problem),
            $outcome->url,
            $outcome->expiresAt,
        );
    }

    #[\NoDiscard]
    public function availability(): AvailabilityFailure|MailAvailability
    {
        $availability = $this->security->delegate(RegistrationPermission::Manage, [AccessPermission::ManageUsers], fn (): LinkMailAvailability|LinkMailAvailabilityFailure => $this->access->linkMailAvailability());

        return match (true) {
            $availability instanceof DelegateFailure, $availability instanceof LinkMailAvailabilityFailure => new AvailabilityFailure($availability->principalIsAnonymous),
            $availability instanceof LinkMailAvailability => new MailAvailability(null === $availability->problem ? null : self::problem($availability->problem)),
        };
    }

    private static function problem(LinkMailProblem $problem): InvitationProblem
    {
        return match ($problem) {
            LinkMailProblem::MainAddressMissing => InvitationProblem::MainAddressMissing,
            LinkMailProblem::MailNotConfigured => InvitationProblem::MailNotConfigured,
            LinkMailProblem::NotDelivered => InvitationProblem::NotDelivered,
        };
    }
}
