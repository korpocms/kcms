<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * A password link just issued: its token, which is never stored, the
 * address that carries it, and when it stops working.
 */
final readonly class IssuedLink
{
    public function __construct(
        #[\SensitiveParameter]
        public string $token,
        #[\SensitiveParameter]
        public string $url,
        public PasswordLinkKind $kind,
        public \DateTimeImmutable $expiresAt,
    ) {}
}
