<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

/**
 * The host of a Chargiertermin, named with its type and city, such as
 * "KStV Askania-Burgundia Bonn".
 */
final readonly class HostView
{
    public function __construct(
        public string $id,
        public string $name,
    ) {}
}
