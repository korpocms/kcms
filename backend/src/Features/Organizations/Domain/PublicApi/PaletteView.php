<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * Every colour of the palette, by name.
 */
final readonly class PaletteView
{
    /**
     * @param list<PaletteColourView> $colours
     */
    public function __construct(public array $colours) {}
}
