<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Model;

/**
 * The personal feed token of an account and when it was created
 * (ADR 038).
 */
final readonly class FeedToken
{
    public function __construct(
        public string $userRef,
        #[\SensitiveParameter]
        public string $token,
        public \DateTimeImmutable $createdAt,
    ) {}
}
