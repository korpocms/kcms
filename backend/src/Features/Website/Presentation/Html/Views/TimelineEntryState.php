<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * One entry of a timeline.
 */
final readonly class TimelineEntryState
{
    /**
     * @param string    $date as the author wrote it, such as "1901" or "Mai 1949"
     * @param null|Html $text null without a text
     */
    public function __construct(
        public string $date,
        public string $title,
        public ?Html $text,
    ) {}
}
