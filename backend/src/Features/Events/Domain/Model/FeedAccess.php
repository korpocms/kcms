<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Model;

/**
 * An account's personal feed: since when its token exists, and the token
 * itself only right after it was created, since only its hash is stored.
 */
final readonly class FeedAccess
{
    public function __construct(
        public ?string $token,
        public \DateTimeImmutable $createdAt,
    ) {}
}
