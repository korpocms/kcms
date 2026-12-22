<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Model;

/**
 * An account's personal feed: its token and since when it exists.
 */
final readonly class FeedAccess
{
    public function __construct(
        #[\SensitiveParameter]
        public string $token,
        public \DateTimeImmutable $createdAt,
    ) {}
}
