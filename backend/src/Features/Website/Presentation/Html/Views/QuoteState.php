<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * What a person said.
 */
final readonly class QuoteState
{
    /**
     * @param null|string $position such as an office or the time as a member; null without one
     */
    public function __construct(
        public Html $quote,
        public string $name,
        public ?string $position,
    ) {}
}
