<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * A member that can hold a position.
 */
final readonly class MemberChoice
{
    public function __construct(
        public string $id,
        public string $name,
    ) {}
}
