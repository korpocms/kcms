<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\PublicApi;

/**
 * The Bierfamilie section of a member's profile: the Leibbursch, null
 * without one, the Leibfüchse, oldest link first, and whether the caller
 * may change the Leibbursch.
 */
final readonly class BierfamilieView
{
    /**
     * @param list<RelativeView> $leibfuechse
     */
    public function __construct(
        public ?RelativeView $leibbursch,
        public array $leibfuechse,
        public bool $canEditLeibbursch,
    ) {}
}
