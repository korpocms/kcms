<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Access\Domain\Model\LoginAttemptKind;
use Kcms\Features\Access\Domain\Model\PasswordLinkKind;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\AddFailedLoginFailure;
use Kcms\Features\Access\Domain\Ports\FailedLoginsFailure;
use Kcms\Features\Access\Domain\Ports\FindUserByEmailFailure;
use Kcms\Features\Access\Domain\Ports\LoginAttemptRepository;
use Kcms\Features\Access\Domain\Ports\UserRepository;
use Psr\Log\LoggerInterface;

/**
 * Mails a reset link to account holders who forgot their password
 * (ADR 030). The caller learns nothing about the account: unknown and
 * blocked accounts, and addresses above the limit of ResetThrottle, get
 * no mail and the same answer as everyone else, and a link that cannot
 * be issued or mailed is only logged. Only what does not depend on the
 * address is refused: mail being unavailable, a client address that
 * asks too often, and a failing database before the account is looked
 * up.
 *
 * Requests are counted in the login attempts, per client address with
 * the delays of failed logins and per e-mail address as entered, whether
 * or not an account exists. Only SHA-256 hashes are stored, and neither
 * the address nor the e-mail address is ever logged.
 */
final readonly class PasswordResetService
{
    public function __construct(
        private UserRepository $users,
        private LoginAttemptRepository $attempts,
        private LoginThrottle $clientThrottle,
        private ResetThrottle $addressThrottle,
        private PasswordLinkService $links,
        private LinkMailing $mailing,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    /**
     * Issues a reset link, valid for 1 hour, for the active account with
     * this e-mail address and mails it. The link replaces every older
     * link of the account. An account without a password gets a reset
     * link as well, which sets its first password.
     *
     * @param null|string $clientAddress the connecting address (REMOTE_ADDR), never a proxy header
     */
    #[\NoDiscard]
    public function requestReset(string $email, ?string $clientAddress): ?RequestResetFailure
    {
        $unavailable = $this->mailing->checkMailAvailability();
        if (null !== $unavailable) {
            return match ($unavailable) {
                CheckMailAvailabilityFailure::MainAddressMissing => RequestResetRefused::MainAddressMissing,
                CheckMailAvailabilityFailure::MailNotConfigured => RequestResetRefused::MailNotConfigured,
            };
        }
        $now = $this->clock->now();
        $email = EmailAddress::normalize($email);
        $client = hash('sha256', 'ip:'.($clientAddress ?? 'unknown'));
        $address = hash('sha256', 'account:'.$email);

        $requests = $this->attempts->failedLogins(LoginAttemptKind::ResetClientAddress, $client, $now);
        if ($requests instanceof FailedLoginsFailure) {
            return RequestResetRefused::DatabaseFailed;
        }
        $retryAfter = $this->clientThrottle->retryAfter($requests, $now);
        if ($retryAfter > 0) {
            $this->logger->notice('Password reset throttled', ['retryAfter' => $retryAfter]);

            return new ResetDelayed($retryAfter);
        }
        if ($this->attempts->addFailedLogin(LoginAttemptKind::ResetClientAddress, $client, $now, $this->clientThrottle->expiresAt($now)) instanceof AddFailedLoginFailure) {
            return RequestResetRefused::DatabaseFailed;
        }

        $requests = $this->attempts->failedLogins(LoginAttemptKind::ResetAccount, $address, $now);
        if ($requests instanceof FailedLoginsFailure) {
            return RequestResetRefused::DatabaseFailed;
        }
        if (!$this->addressThrottle->allows($requests)) {
            $this->logger->notice('Password reset ignored: too many requests for the address');

            return null;
        }
        if ($this->attempts->addFailedLogin(LoginAttemptKind::ResetAccount, $address, $now, $this->addressThrottle->expiresAt($now)) instanceof AddFailedLoginFailure) {
            return RequestResetRefused::DatabaseFailed;
        }

        $user = $this->users->findByEmail($email);
        if (FindUserByEmailFailure::DatabaseFailed === $user) {
            return RequestResetRefused::DatabaseFailed;
        }
        if (!$user instanceof User || null !== $user->blockedAt) {
            $this->logger->info('Password reset requested for no active account');

            return null;
        }
        $this->mailLink($user);

        return null;
    }

    /**
     * Issues the link and mails it. A failure is only logged: telling the
     * caller would reveal that the account exists.
     */
    private function mailLink(User $user): void
    {
        $link = $this->links->issue($user, PasswordLinkKind::Reset, LinkLifetime::SELF_SERVICE_RESET_SECONDS, null);
        if ($link instanceof IssueLinkFailure) {
            $this->logger->error('Password reset link not issued', ['user' => $user->id, 'failure' => $link]);

            return;
        }
        $failure = $this->mailing->mailLink($user, $link);
        if (null !== $failure) {
            $this->logger->warning('Password reset link not mailed', ['user' => $user->id, 'failure' => $failure]);

            return;
        }
        $this->logger->info('Password reset link mailed', ['user' => $user->id]);
    }
}
