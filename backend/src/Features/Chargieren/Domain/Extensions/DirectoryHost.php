<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Extensions;

/**
 * The ID of an organization and its name as a host, with its type and
 * city, such as "KStV Askania-Burgundia Bonn".
 */
final readonly class DirectoryHost
{
    public function __construct(
        public string $id,
        public string $name,
    ) {}
}
