<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Access\Domain\Model\Session;
use Kcms\Features\Access\Domain\Ports\SessionRepository;

/**
 * Starts, resolves, and ends sessions (ADR 030). A token is 32 random
 * bytes, sent to the browser in Base64url; the database stores only its
 * SHA-256 hash, so a database leak yields no valid session.
 */
final readonly class SessionService
{
    private const string TOKEN = '/^[A-Za-z0-9_-]{43}$/';

    public function __construct(
        private SessionRepository $sessions,
        private SessionLifetime $lifetime,
        private Clock $clock,
    ) {}

    /**
     * Starts a session for the user and returns its token.
     */
    public function start(string $userId): string
    {
        $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
        $now = $this->clock->now();
        $this->sessions->add(new Session(self::hash($token), $userId, $now, $now, $this->lifetime->expiresAt($now, $now)));

        return $token;
    }

    /**
     * The unexpired session of a token. Its last activity is updated when
     * the touch interval has passed.
     */
    public function resolve(#[\SensitiveParameter] string $token): ?Session
    {
        if (1 !== preg_match(self::TOKEN, $token)) {
            return null;
        }
        $hash = self::hash($token);
        $now = $this->clock->now();
        $session = $this->sessions->unexpired($hash, $now);
        if (null === $session || !hash_equals($session->tokenHash, $hash)) {
            return null;
        }
        if ($this->lifetime->needsTouch($session, $now)) {
            $expiresAt = $this->lifetime->expiresAt($session->createdAt, $now);
            $this->sessions->touch($hash, $now, $expiresAt);
            $session = new Session($hash, $session->userId, $session->createdAt, $now, $expiresAt);
        }

        return $session;
    }

    public function end(#[\SensitiveParameter] string $token): void
    {
        if (1 === preg_match(self::TOKEN, $token)) {
            $this->sessions->delete(self::hash($token));
        }
    }

    private static function hash(#[\SensitiveParameter] string $token): string
    {
        return hash('sha256', $token);
    }
}
