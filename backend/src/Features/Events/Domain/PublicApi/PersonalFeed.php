<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * The caller's personal feed: since when its token exists, and the token
 * only right after it was created, since only its hash is stored
 * (ADR 038).
 */
final readonly class PersonalFeed
{
    public function __construct(
        public ?string $token,
        public \DateTimeImmutable $createdAt,
    ) {}
}
