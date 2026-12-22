<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Access\Domain\Model\IssuedLink;
use Kcms\Features\Access\Domain\Model\PasswordLinkKind;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\ActivationFailure;
use Kcms\Features\Access\Domain\Ports\CheckAvailabilityFailure;
use Kcms\Features\Access\Domain\Ports\PasswordLinkMailer;
use Kcms\Features\Access\Domain\Ports\ResetFailure;
use Psr\Log\LoggerInterface;

/**
 * Mails issued password links by their kind, and tells account holders
 * about reset links someone else was shown (ADR 030).
 */
final readonly class LinkMailing
{
    public function __construct(
        private PasswordLinkMailer $mailer,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    /**
     * Null if links can be mailed now. Check it before issuing a link, so
     * an older one stays valid when nothing can be sent.
     */
    #[\NoDiscard]
    public function checkMailAvailability(): ?CheckMailAvailabilityFailure
    {
        return match ($this->mailer->checkAvailability()) {
            null => null,
            CheckAvailabilityFailure::MainAddressMissing => CheckMailAvailabilityFailure::MainAddressMissing,
            CheckAvailabilityFailure::MailNotConfigured => CheckMailAvailabilityFailure::MailNotConfigured,
        };
    }

    /**
     * Mails the link to the account: an activation link while the
     * account has no password, else a reset link.
     */
    #[\NoDiscard]
    public function mailLink(User $user, IssuedLink $link): ?MailLinkFailure
    {
        return match ($link->kind) {
            PasswordLinkKind::Activation => match ($this->mailer->activation($user, $link->url, $link->expiresAt)) {
                null => null,
                ActivationFailure::MainAddressMissing => MailLinkFailure::MainAddressMissing,
                ActivationFailure::MailNotConfigured => MailLinkFailure::MailNotConfigured,
                ActivationFailure::NotDelivered => MailLinkFailure::NotDelivered,
            },
            PasswordLinkKind::Reset => match ($this->mailer->reset($user, $link->url, $link->expiresAt)) {
                null => null,
                ResetFailure::MainAddressMissing => MailLinkFailure::MainAddressMissing,
                ResetFailure::MailNotConfigured => MailLinkFailure::MailNotConfigured,
                ResetFailure::NotDelivered => MailLinkFailure::NotDelivered,
            },
        };
    }

    /**
     * Tells the account holder that someone was shown a reset link for
     * the account. A failure is only logged: the link works anyway.
     *
     * @param string $issuerName the display name of the one who was shown it
     */
    public function announceShownReset(User $user, string $issuerName): void
    {
        $failure = $this->mailer->adminNotice($user, $issuerName, $this->clock->now());
        if (null !== $failure) {
            $this->logger->warning('Password link notice not sent', ['user' => $user->id, 'failure' => $failure]);
        }
    }
}
