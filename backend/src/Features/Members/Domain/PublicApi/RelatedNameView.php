<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * Another contact, by its full name, and what it is to the contact, such
 * as "Leibbursch".
 */
final readonly class RelatedNameView
{
    public function __construct(
        public string $label,
        public string $name,
    ) {}
}
