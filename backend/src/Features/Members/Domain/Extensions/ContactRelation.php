<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * The member with relatedId is to the member with memberId what the
 * label says, such as "Leibbursch".
 */
final readonly class ContactRelation
{
    public function __construct(
        public string $memberId,
        public string $label,
        public string $relatedId,
    ) {}
}
