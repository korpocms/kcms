<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * The account a valid password link belongs to, for the page that sets
 * the password.
 */
final readonly class PasswordLinkView
{
    public function __construct(
        public PasswordLinkPurpose $purpose,
        public string $displayName,
        public string $email,
    ) {}
}
