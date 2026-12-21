<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\PublicApi;

/**
 * The KV section of a member's profile: the number and its link, and
 * whether the caller may change the number.
 */
final readonly class KvProfileView
{
    public function __construct(
        public KvNumberView $number,
        public bool $canEdit,
    ) {}
}
