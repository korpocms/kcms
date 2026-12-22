<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Events\Domain\Extensions\CalendarSemester;
use Kcms\Features\Events\Domain\Extensions\SemesterCalendar;
use Kcms\Features\Events\Domain\Extensions\SemestersDenied;
use Kcms\Features\Events\Domain\Extensions\SemestersFailure;
use Kcms\Features\Events\Domain\Extensions\SemestersUnavailable;
use Kcms\Features\Events\Domain\PublicApi\EventsPermission;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersOnDenied as SemesterListDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersOnFailure as SemesterListFailure;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersOnUnavailable as SemesterListUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersPermission;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterView;

/**
 * The semesters of the Semesters feature for filtering events. Filtering
 * events by semester includes reading the semesters, so the caller who
 * may see events is lent semesters.view for it (ADR 027).
 */
final readonly class SemestersSemesterCalendar implements SemesterCalendar
{
    public function __construct(
        private SemestersFacade $semesters,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function semestersOn(array $days): array|SemestersFailure
    {
        $semesters = $this->security->delegate(EventsPermission::View, [SemestersPermission::View], fn (): array|SemesterListFailure => $this->semesters->semestersOn($days));

        return match (true) {
            $semesters instanceof DelegateFailure => new SemestersDenied($semesters->principalIsAnonymous),
            $semesters instanceof SemesterListDenied => new SemestersDenied($semesters->principalIsAnonymous),
            $semesters instanceof SemesterListUnavailable => SemestersUnavailable::Failed,
            is_array($semesters) => array_map(
                static fn (SemesterView $semester): CalendarSemester => new CalendarSemester($semester->id, $semester->displayName, $semester->startsOn),
                $semesters,
            ),
        };
    }
}
