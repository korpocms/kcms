<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Access\Domain\Model\LoginAttemptKind;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\AddFailedLoginFailure;
use Kcms\Features\Access\Domain\Ports\ChangePasswordHashFailure;
use Kcms\Features\Access\Domain\Ports\ClearFailedLoginsFailure;
use Kcms\Features\Access\Domain\Ports\FailedLoginsFailure;
use Kcms\Features\Access\Domain\Ports\FindUserByEmailFailure;
use Kcms\Features\Access\Domain\Ports\LoginAttemptRepository;
use Kcms\Features\Access\Domain\Ports\UserRepository;
use Psr\Log\LoggerInterface;

/**
 * Checks login credentials with the brute-force delay of ADR 030.
 *
 * Failures are counted per account and per client address. The account is
 * keyed by the e-mail address as entered, whether or not an account
 * exists, so the delay does not reveal existing accounts either. Only
 * SHA-256 hashes of the address and the e-mail address are stored, and
 * neither is ever logged.
 */
final readonly class LoginService
{
    public function __construct(
        private UserRepository $users,
        private LoginAttemptRepository $attempts,
        private PasswordHasher $hasher,
        private LoginThrottle $throttle,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    /**
     * @param null|string $clientAddress the connecting address (REMOTE_ADDR), never a proxy header
     */
    #[\NoDiscard]
    public function login(string $email, #[\SensitiveParameter] string $password, ?string $clientAddress): LoginFailure|User
    {
        $email = EmailAddress::normalize($email);
        $subjects = [
            [LoginAttemptKind::Account, hash('sha256', 'account:'.$email)],
            [LoginAttemptKind::ClientAddress, hash('sha256', 'ip:'.($clientAddress ?? 'unknown'))],
        ];
        $now = $this->clock->now();

        $retryAfter = 0;
        foreach ($subjects as [$kind, $subject]) {
            $failures = $this->attempts->failedLogins($kind, $subject, $now);
            if ($failures instanceof FailedLoginsFailure) {
                return LoginRefused::DatabaseFailed;
            }
            $retryAfter = max($retryAfter, $this->throttle->retryAfter($failures, $now));
        }
        if ($retryAfter > 0) {
            $this->logger->notice('Login throttled', ['retryAfter' => $retryAfter]);

            return new LoginDelayed($retryAfter);
        }

        $user = $this->users->findByEmail($email);
        if (FindUserByEmailFailure::DatabaseFailed === $user) {
            return LoginRefused::DatabaseFailed;
        }
        $user = $user instanceof User ? $user : null;
        $valid = $this->hasher->verify($password, $user?->passwordHash) && null !== $user && null === $user->blockedAt;

        if (null === $user || null === $user->passwordHash || !$valid) {
            foreach ($subjects as [$kind, $subject]) {
                if ($this->attempts->addFailedLogin($kind, $subject, $now, $this->throttle->expiresAt($now)) instanceof AddFailedLoginFailure) {
                    return LoginRefused::DatabaseFailed;
                }
            }
            $this->logger->info('Login failed');

            return LoginRefused::InvalidCredentials;
        }

        if ($this->attempts->clearFailedLogins(LoginAttemptKind::Account, $subjects[0][1]) instanceof ClearFailedLoginsFailure) {
            return LoginRefused::DatabaseFailed;
        }
        if ($this->hasher->needsRehash($user->passwordHash)
            && $this->users->changePasswordHash($user->id, $this->hasher->hash($password)) instanceof ChangePasswordHashFailure) {
            return LoginRefused::DatabaseFailed;
        }
        $this->logger->info('Login succeeded', ['user' => $user->id]);

        return $user;
    }
}
