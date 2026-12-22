<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Access\Domain\Model\IssuedLink;
use Kcms\Features\Access\Domain\Model\PasswordLink;
use Kcms\Features\Access\Domain\Model\PasswordLinkKind;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\ChangePasswordHashFailure;
use Kcms\Features\Access\Domain\Ports\DeletePasswordLinkFailure;
use Kcms\Features\Access\Domain\Ports\DeleteUserSessionsFailure;
use Kcms\Features\Access\Domain\Ports\FindPasswordLinkFailure;
use Kcms\Features\Access\Domain\Ports\FindUserByIdFailure;
use Kcms\Features\Access\Domain\Ports\LinkAddress;
use Kcms\Features\Access\Domain\Ports\LinkUrlFailure;
use Kcms\Features\Access\Domain\Ports\PasswordLinkRepository;
use Kcms\Features\Access\Domain\Ports\ReplacePasswordLinkFailure;
use Kcms\Features\Access\Domain\Ports\SessionRepository;
use Kcms\Features\Access\Domain\Ports\UserRepository;
use Random\RandomException;

/**
 * Issues, checks, and uses the single-use links that set a password
 * (ADR 030). A token is 32 random bytes in Base64url, as for sessions;
 * only its SHA-256 hash is stored. An account has at most one live link:
 * a new link replaces the older one of any kind. A link is invalid once
 * it expired, was used or replaced, or its account is blocked.
 */
final readonly class PasswordLinkService
{
    private const string TOKEN = '/^[A-Za-z0-9_-]{43}$/';

    public function __construct(
        private PasswordLinkRepository $links,
        private UserRepository $users,
        private SessionRepository $sessions,
        private PasswordPolicy $policy,
        private PasswordHasher $hasher,
        private LinkAddress $address,
        private Clock $clock,
    ) {}

    /**
     * Issues a link for the user, which replaces every older link of the
     * account.
     *
     * @param null|string $issuedBy the user who issues it, null if the account holder asked for it
     */
    #[\NoDiscard]
    public function issue(User $user, PasswordLinkKind $kind, int $lifetimeSeconds, ?string $issuedBy): IssuedLink|IssueLinkFailure
    {
        try {
            $bytes = random_bytes(32);
        } catch (RandomException) {
            return IssueLinkFailure::RandomnessFailed;
        }
        $token = rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
        $url = $this->address->url($token);
        if ($url instanceof LinkUrlFailure) {
            return IssueLinkFailure::ConfigurationFailed;
        }
        $now = $this->clock->now();

        try {
            $expiresAt = $now->modify(sprintf('+%d seconds', $lifetimeSeconds));
        } catch (\DateMalformedStringException $e) {
            throw new Unrecoverable('a whole number of seconds is a valid relative date', $e);
        }
        if ($this->links->replace(new PasswordLink($user->id, self::hash($token), $kind, $issuedBy, $now, $expiresAt)) instanceof ReplacePasswordLinkFailure) {
            return IssueLinkFailure::DatabaseFailed;
        }

        return new IssuedLink($token, $url, $kind, $expiresAt);
    }

    /**
     * The link of a token and its account, without using it up.
     */
    #[\NoDiscard]
    public function find(#[\SensitiveParameter] string $token): FindLinkFailure|FoundLink
    {
        if (1 !== preg_match(self::TOKEN, $token)) {
            return FindLinkFailure::Invalid;
        }
        $hash = self::hash($token);
        $link = $this->links->findUnexpired($hash, $this->clock->now());
        if ($link instanceof FindPasswordLinkFailure) {
            return match ($link) {
                FindPasswordLinkFailure::NotFound => FindLinkFailure::Invalid,
                FindPasswordLinkFailure::CorruptRecord => FindLinkFailure::CorruptRecord,
                FindPasswordLinkFailure::DatabaseFailed => FindLinkFailure::DatabaseFailed,
            };
        }
        if (!hash_equals($link->tokenHash, $hash)) {
            return FindLinkFailure::Invalid;
        }
        $user = $this->users->findById($link->userId);
        if ($user instanceof FindUserByIdFailure) {
            return match ($user) {
                FindUserByIdFailure::NotFound => FindLinkFailure::Invalid,
                FindUserByIdFailure::DatabaseFailed => FindLinkFailure::DatabaseFailed,
            };
        }
        if (null !== $user->blockedAt) {
            return FindLinkFailure::Invalid;
        }

        return new FoundLink($link, $user);
    }

    /**
     * Sets the password with the link, uses up the link, and ends every
     * session of the account. A rejected password keeps the link valid.
     *
     * @return UseLinkFailure|User the account, with its new password
     */
    #[\NoDiscard]
    public function use(#[\SensitiveParameter] string $token, #[\SensitiveParameter] string $password): UseLinkFailure|User
    {
        $found = $this->find($token);
        if ($found instanceof FindLinkFailure) {
            return match ($found) {
                FindLinkFailure::Invalid => UseLinkFailure::Invalid,
                FindLinkFailure::CorruptRecord => UseLinkFailure::CorruptRecord,
                FindLinkFailure::DatabaseFailed => UseLinkFailure::DatabaseFailed,
            };
        }
        $rejected = $this->policy->check($password);
        if (null !== $rejected) {
            return match ($rejected) {
                CheckPasswordFailure::TooShort => UseLinkFailure::PasswordTooShort,
                CheckPasswordFailure::TooLong => UseLinkFailure::PasswordTooLong,
            };
        }

        $user = $found->user;
        $passwordHash = $this->hasher->hash($password);
        if ($this->users->changePasswordHash($user->id, $passwordHash) instanceof ChangePasswordHashFailure
            || $this->links->delete($user->id) instanceof DeletePasswordLinkFailure
            || $this->sessions->deleteForUser($user->id) instanceof DeleteUserSessionsFailure) {
            return UseLinkFailure::DatabaseFailed;
        }

        return new User($user->id, $user->email, $user->displayName, $passwordHash, $user->blockedAt, $user->adminAt, $user->createdAt);
    }

    private static function hash(#[\SensitiveParameter] string $token): string
    {
        return hash('sha256', $token);
    }
}
