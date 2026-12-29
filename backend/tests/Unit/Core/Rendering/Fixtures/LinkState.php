<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Rendering\Fixtures;

use Kcms\Core\Rendering\PublicApi\Html;

final readonly class LinkState
{
    public function __construct(
        public string $href,
        public string $label,
        public ?Html $inner,
    ) {}
}
