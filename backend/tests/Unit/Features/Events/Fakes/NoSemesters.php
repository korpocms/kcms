<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Events\Fakes;

use Kcms\Features\Events\Domain\Extensions\SemesterCalendar;

/**
 * A calendar that knows no semesters.
 */
final readonly class NoSemesters implements SemesterCalendar
{
    #[\NoDiscard]
    public function semestersOn(array $days): array
    {
        return [];
    }
}
