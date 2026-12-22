<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\Extensions\GroupLock;
use Kcms\Features\Access\Domain\Extensions\IsLockedFailure;
use Kcms\Features\Semesters\Domain\PublicApi\IsPositionArchivedFailure;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;

/**
 * Keeps the permissions of archived positions unchanged (PRD 005).
 */
final readonly class ArchivedPositionLock implements GroupLock
{
    private const string POSITION_GROUP = 'semesters.position:';

    public function __construct(private SemestersFacade $semesters) {}

    #[\NoDiscard]
    public function isLocked(string $groupReference): bool|IsLockedFailure
    {
        if (!str_starts_with($groupReference, self::POSITION_GROUP)) {
            return false;
        }
        $archived = $this->semesters->isPositionArchived(substr($groupReference, strlen(self::POSITION_GROUP)));

        return $archived instanceof IsPositionArchivedFailure ? IsLockedFailure::Unavailable : $archived;
    }
}
