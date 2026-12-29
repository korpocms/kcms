<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * The text block: an optional heading and formatted text.
 */
final readonly class TextBlockState
{
    public function __construct(
        public ?string $title,
        public Html $text,
    ) {}
}
