<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

/**
 * What happened in a membership in one semester of the calendar, given as
 * its year and S for summer or W for winter, such as 2014W.
 */
final readonly class StepView
{
    public function __construct(
        public string $semester,
        public string $title,
        public ?string $note,
    ) {}
}
