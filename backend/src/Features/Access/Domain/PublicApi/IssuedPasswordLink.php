<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * A password link that was issued. The address is set when it was shown
 * and when its mail failed, so the one who issued it can pass it on, and
 * it is never available again: only the hash of its token is stored.
 * Without a main address it is a path, which the browser that shows it
 * completes with its own origin.
 */
final readonly class IssuedPasswordLink
{
    /**
     * @param null|LinkMailProblem $mailProblem why the mail failed, only with the outcome MailFailed
     */
    public function __construct(
        public IssuedLinkOutcome $outcome,
        public PasswordLinkPurpose $purpose,
        public \DateTimeImmutable $expiresAt,
        #[\SensitiveParameter]
        public ?string $url,
        public ?LinkMailProblem $mailProblem,
    ) {}
}
