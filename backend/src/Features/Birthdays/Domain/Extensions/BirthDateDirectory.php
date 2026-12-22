<?php

declare(strict_types=1);

namespace Kcms\Features\Birthdays\Domain\Extensions;

/**
 * The days of birth of the members. App implements it with the feature
 * that owns members, which this feature does not know (ADR 001); that
 * feature decides who may read them and which members count.
 */
interface BirthDateDirectory
{
    /**
     * @return BirthDatesFailure|list<BirthDateEntry>
     */
    #[\NoDiscard]
    public function birthDates(): array|BirthDatesFailure;
}
