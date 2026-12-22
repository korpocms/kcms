<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * A password link that was issued. The address is set only for the
 * delivery Show, and it is never available again: only the hash of its
 * token is stored. Without a configured origin it is a path, which the
 * browser that shows it completes with its own origin.
 */
final readonly class IssuedPasswordLink
{
    public function __construct(
        public LinkDelivery $delivery,
        public PasswordLinkPurpose $purpose,
        public \DateTimeImmutable $expiresAt,
        #[\SensitiveParameter]
        public ?string $url,
    ) {}
}
