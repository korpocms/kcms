<?php

declare(strict_types=1);

namespace Kcms\Features\Beta\Domain\PublicApi;

final readonly class BetaFacade
{
    public function __construct(public string $name) {}
}
