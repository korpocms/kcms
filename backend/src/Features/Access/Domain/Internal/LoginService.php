<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Access\Domain\Model\CredentialsRejected;
use Kcms\Features\Access\Domain\Model\LoginAttemptKind;
use Kcms\Features\Access\Domain\Model\LoginDelayed;
use Kcms\Features\Access\Domain\Model\User;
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
     *
     * @throws LoginDelayed        while a delay for the account or the address runs
     * @throws CredentialsRejected if the credentials do not belong to an active account
     */
    public function login(string $email, #[\SensitiveParameter] string $password, ?string $clientAddress): User
    {
        $email = EmailAddress::normalize($email);
        $subjects = [
            LoginAttemptKind::Account->value => hash('sha256', 'account:'.$email),
            LoginAttemptKind::ClientAddress->value => hash('sha256', 'ip:'.($clientAddress ?? 'unknown')),
        ];
        $now = $this->clock->now();

        $retryAfter = 0;
        foreach ($subjects as $kind => $subject) {
            $failures = $this->attempts->unexpiredFailures(LoginAttemptKind::from($kind), $subject, $now);
            $retryAfter = max($retryAfter, $this->throttle->retryAfter($failures, $now));
        }
        if ($retryAfter > 0) {
            $this->logger->notice('Login throttled', ['retryAfter' => $retryAfter]);

            throw new LoginDelayed($retryAfter);
        }

        $user = $this->users->byEmail($email);
        if (null === $user || null === $user->passwordHash) {
            $this->hasher->verifyNothing($password);
            $valid = false;
        } else {
            $valid = $this->hasher->verify($password, $user->passwordHash) && !$user->blocked;
        }

        if (null === $user || null === $user->passwordHash || !$valid) {
            foreach ($subjects as $kind => $subject) {
                $this->attempts->addFailure(LoginAttemptKind::from($kind), $subject, $now, $this->throttle->expiresAt($now));
            }
            $this->logger->info('Login failed');

            throw new CredentialsRejected();
        }

        $this->attempts->clear(LoginAttemptKind::Account, $subjects[LoginAttemptKind::Account->value]);
        if ($this->hasher->needsRehash($user->passwordHash)) {
            $this->users->changePasswordHash($user->id, $this->hasher->hash($password));
        }
        $this->logger->info('Login succeeded', ['user' => $user->id]);

        return $user;
    }
}
