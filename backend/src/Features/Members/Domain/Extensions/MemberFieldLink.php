<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * A link a feature offers next to its fields, such as the member's page
 * on another site.
 */
final readonly class MemberFieldLink
{
    public function __construct(
        public string $label,
        public string $url,
    ) {}
}
