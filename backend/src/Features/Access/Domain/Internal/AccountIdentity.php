<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

/**
 * The e-mail address, normalized (ADR 030), and the trimmed display name
 * of a new account.
 */
final readonly class AccountIdentity
{
    private const int MAX_DISPLAY_NAME_LENGTH = 100;

    private function __construct(
        public string $email,
        public string $displayName,
    ) {}

    #[\NoDiscard]
    public static function parse(string $email, string $displayName): ParseAccountIdentityFailure|self
    {
        $email = EmailAddress::normalize($email);
        if (!EmailAddress::isValid($email)) {
            return ParseAccountIdentityFailure::InvalidEmail;
        }
        $displayName = trim($displayName);
        if ('' === $displayName || mb_strlen($displayName, 'UTF-8') > self::MAX_DISPLAY_NAME_LENGTH) {
            return ParseAccountIdentityFailure::InvalidDisplayName;
        }

        return new self($email, $displayName);
    }
}
