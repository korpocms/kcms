<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\Extensions\GroupLock;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;

/**
 * Keeps the permissions of archived positions unchanged (PRD 005).
 */
final readonly class ArchivedPositionLock implements GroupLock
{
    private const string POSITION_GROUP = 'semesters.position:';

    public function __construct(private SemestersFacade $semesters) {}

    public function isLocked(string $groupReference): bool
    {
        return str_starts_with($groupReference, self::POSITION_GROUP)
            && $this->semesters->isPositionArchived(substr($groupReference, strlen(self::POSITION_GROUP)));
    }
}
