<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Model;

/**
 * The personal feed token of an account, known only by when it was
 * created: the token itself is never stored (ADR 038).
 */
final readonly class FeedToken
{
    public function __construct(
        public string $userRef,
        public \DateTimeImmutable $createdAt,
    ) {}
}
