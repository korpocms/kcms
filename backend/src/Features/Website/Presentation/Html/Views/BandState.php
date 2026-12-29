<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * A rendered block on its background, across the whole window.
 */
final readonly class BandState
{
    public function __construct(
        public BandTone $tone,
        public Html $block,
    ) {}
}
