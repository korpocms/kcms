<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * The caller's personal feed: its token and since when it exists
 * (ADR 038).
 */
final readonly class PersonalFeed
{
    public function __construct(
        #[\SensitiveParameter]
        public string $token,
        public \DateTimeImmutable $createdAt,
    ) {}
}
