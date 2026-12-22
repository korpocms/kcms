<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Circulars\Fakes;

use Kcms\Features\Circulars\Domain\Extensions\AudienceMember;
use Kcms\Features\Circulars\Domain\Extensions\AudienceMembersFailure;
use Kcms\Features\Circulars\Domain\Extensions\AudienceStatus;
use Kcms\Features\Circulars\Domain\Extensions\AudienceStatusesFailure;
use Kcms\Features\Circulars\Domain\Extensions\CircularAudience;

/**
 * Fixed statuses and members.
 */
final readonly class FakeAudience implements CircularAudience
{
    /**
     * @param AudienceStatusesFailure|list<AudienceStatus> $statuses
     * @param AudienceMembersFailure|list<AudienceMember>  $members
     */
    public function __construct(
        private array|AudienceStatusesFailure $statuses = [],
        private array|AudienceMembersFailure $members = [],
    ) {}

    public function statuses(): array|AudienceStatusesFailure
    {
        return $this->statuses;
    }

    public function members(): array|AudienceMembersFailure
    {
        return $this->members;
    }
}
