<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\Model;

/**
 * A member's number in the Kartellverband, such as A123.
 */
final readonly class KvMembership
{
    public function __construct(
        public string $memberRef,
        public string $kvNumber,
    ) {}
}
