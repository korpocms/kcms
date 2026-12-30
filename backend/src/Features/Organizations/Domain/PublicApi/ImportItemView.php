<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * An entry of a file to import: its key, its type and name, such as KStV
 * Askania-Burgundia, and its city.
 */
final readonly class ImportItemView
{
    public function __construct(
        public string $key,
        public string $title,
        public string $city,
    ) {}
}
