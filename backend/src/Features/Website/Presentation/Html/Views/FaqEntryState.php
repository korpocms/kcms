<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * A question with its answer.
 */
final readonly class FaqEntryState
{
    public function __construct(
        public string $question,
        public Html $answer,
    ) {}
}
