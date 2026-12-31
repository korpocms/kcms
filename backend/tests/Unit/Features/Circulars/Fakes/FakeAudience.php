<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Circulars\Fakes;

use Kcms\Features\Circulars\Domain\Extensions\AudienceList;
use Kcms\Features\Circulars\Domain\Extensions\AudienceListMembersFailure;
use Kcms\Features\Circulars\Domain\Extensions\AudienceListsFailure;
use Kcms\Features\Circulars\Domain\Extensions\AudienceMember;
use Kcms\Features\Circulars\Domain\Extensions\AudienceMembersFailure;
use Kcms\Features\Circulars\Domain\Extensions\AudienceStatus;
use Kcms\Features\Circulars\Domain\Extensions\AudienceStatusesFailure;
use Kcms\Features\Circulars\Domain\Extensions\CircularAudience;

/**
 * Fixed statuses, members, and Verteiler.
 */
final readonly class FakeAudience implements CircularAudience
{
    /**
     * @param AudienceStatusesFailure|list<AudienceStatus>           $statuses
     * @param AudienceMembersFailure|list<AudienceMember>            $members
     * @param AudienceListsFailure|list<AudienceList>                $lists
     * @param array<string, AudienceListMembersFailure|list<string>> $listMemberIds by list ID; any other list is unknown
     */
    public function __construct(
        private array|AudienceStatusesFailure $statuses = [],
        private array|AudienceMembersFailure $members = [],
        private array|AudienceListsFailure $lists = [],
        private array $listMemberIds = [],
    ) {}

    public function statuses(): array|AudienceStatusesFailure
    {
        return $this->statuses;
    }

    public function members(): array|AudienceMembersFailure
    {
        return $this->members;
    }

    public function lists(): array|AudienceListsFailure
    {
        return $this->lists;
    }

    public function listMemberIds(string $listId): array|AudienceListMembersFailure
    {
        return $this->listMemberIds[$listId] ?? AudienceListMembersFailure::UnknownList;
    }
}
