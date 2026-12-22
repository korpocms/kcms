<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Birthdays\Domain\Extensions\BirthDateDirectory;
use Kcms\Features\Birthdays\Domain\Extensions\BirthDateEntry;
use Kcms\Features\Birthdays\Domain\Extensions\BirthDatesDenied;
use Kcms\Features\Birthdays\Domain\Extensions\BirthDatesFailure;
use Kcms\Features\Birthdays\Domain\Extensions\BirthDatesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\BirthDatesDenied as MembersBirthDatesDenied;
use Kcms\Features\Members\Domain\PublicApi\BirthDatesFailure as MembersBirthDatesFailure;
use Kcms\Features\Members\Domain\PublicApi\BirthDatesUnavailable as MembersBirthDatesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MemberBirthDate;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;

/**
 * The days of birth of the Members feature for the Birthdays feature.
 * Members decides who reads them: every logged-in user, without those who
 * left or died.
 */
final readonly class MembersBirthdaysDirectory implements BirthDateDirectory
{
    public function __construct(private MembersFacade $members) {}

    #[\NoDiscard]
    public function birthDates(): array|BirthDatesFailure
    {
        $dates = $this->members->birthDates();
        if ($dates instanceof MembersBirthDatesFailure) {
            return match (true) {
                $dates instanceof MembersBirthDatesDenied => new BirthDatesDenied($dates->principalIsAnonymous),
                $dates instanceof MembersBirthDatesUnavailable => BirthDatesUnavailable::Failed,
            };
        }

        return array_map(
            static fn (MemberBirthDate $date): BirthDateEntry => new BirthDateEntry($date->memberId, $date->name, $date->birthDate),
            $dates,
        );
    }
}
