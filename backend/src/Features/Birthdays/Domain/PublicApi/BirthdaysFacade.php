<?php

declare(strict_types=1);

namespace Kcms\Features\Birthdays\Domain\PublicApi;

use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Birthdays\Domain\Extensions\BirthDateDirectory;
use Kcms\Features\Birthdays\Domain\Extensions\BirthDatesDenied;
use Kcms\Features\Birthdays\Domain\Extensions\BirthDatesFailure;
use Kcms\Features\Birthdays\Domain\Extensions\BirthDatesUnavailable;
use Kcms\Features\Birthdays\Domain\Internal\Milestones;
use Kcms\Features\Birthdays\Domain\Model\Birthday;

/**
 * The birthdays of the members, all or only the milestones: every tenth
 * from 30 to 50, every fifth from 50 to 80, and every one from 80 on.
 * The days of birth come from the birth date directory, which decides
 * who may read them.
 */
final readonly class BirthdaysFacade
{
    public function __construct(private BirthDateDirectory $members) {}

    /**
     * The birthdays from from to before to, each YYYY-MM-DD, oldest
     * first: only the milestones, or all.
     *
     * @return BirthdaysBetweenFailure|list<BirthdayView>
     */
    #[Unprotected]
    #[\NoDiscard]
    public function birthdaysBetween(string $from, string $to, bool $milestonesOnly = true): array|BirthdaysBetweenFailure
    {
        $members = $this->members->birthDates();
        if ($members instanceof BirthDatesFailure) {
            return match (true) {
                $members instanceof BirthDatesDenied => new BirthdaysBetweenDenied($members->principalIsAnonymous),
                $members instanceof BirthDatesUnavailable => BirthdaysBetweenUnavailable::MembersUnavailable,
            };
        }

        return array_map(
            static fn (Birthday $birthday): BirthdayView => new BirthdayView($birthday->memberId, $birthday->name, $birthday->date, $birthday->age),
            Milestones::between($members, $from, $to, $milestonesOnly),
        );
    }
}
