<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Access\Domain\Model\Session;
use Kcms\Features\Access\Domain\Ports\AddSessionFailure;
use Kcms\Features\Access\Domain\Ports\DeleteSessionFailure;
use Kcms\Features\Access\Domain\Ports\FindSessionFailure;
use Kcms\Features\Access\Domain\Ports\SessionRepository;
use Kcms\Features\Access\Domain\Ports\TouchSessionFailure;
use Random\RandomException;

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
    #[\NoDiscard]
    public function start(string $userId): StartSessionFailure|string
    {
        try {
            $bytes = random_bytes(32);
        } catch (RandomException) {
            return StartSessionFailure::RandomnessFailed;
        }
        $token = rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
        $now = $this->clock->now();
        $added = $this->sessions->add(new Session(self::hash($token), $userId, $now, $now, $this->lifetime->expiresAt($now, $now)));

        return $added instanceof AddSessionFailure ? StartSessionFailure::DatabaseFailed : $token;
    }

    /**
     * The unexpired session of a token. Its last activity is updated when
     * the touch interval has passed.
     */
    #[\NoDiscard]
    public function resolve(#[\SensitiveParameter] string $token): ResolveSessionFailure|Session
    {
        if (1 !== preg_match(self::TOKEN, $token)) {
            return ResolveSessionFailure::NotFound;
        }
        $hash = self::hash($token);
        $now = $this->clock->now();
        $session = $this->sessions->findUnexpired($hash, $now);
        if ($session instanceof FindSessionFailure) {
            return match ($session) {
                FindSessionFailure::NotFound => ResolveSessionFailure::NotFound,
                FindSessionFailure::DatabaseFailed => ResolveSessionFailure::DatabaseFailed,
            };
        }
        if (!hash_equals($session->tokenHash, $hash)) {
            return ResolveSessionFailure::NotFound;
        }
        if ($this->lifetime->needsTouch($session, $now)) {
            $expiresAt = $this->lifetime->expiresAt($session->createdAt, $now);
            if ($this->sessions->touch($hash, $now, $expiresAt) instanceof TouchSessionFailure) {
                return ResolveSessionFailure::DatabaseFailed;
            }
            $session = new Session($hash, $session->userId, $session->createdAt, $now, $expiresAt);
        }

        return $session;
    }

    /**
     * Ends the session of the token, if it exists.
     */
    #[\NoDiscard]
    public function end(#[\SensitiveParameter] string $token): ?EndSessionFailure
    {
        if (1 !== preg_match(self::TOKEN, $token)) {
            return null;
        }

        return $this->sessions->delete(self::hash($token)) instanceof DeleteSessionFailure ? EndSessionFailure::DatabaseFailed : null;
    }

    private static function hash(#[\SensitiveParameter] string $token): string
    {
        return hash('sha256', $token);
    }
}
