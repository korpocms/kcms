<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Access\Domain\Extensions\NamedGroup;
use Kcms\Features\Access\Domain\Extensions\PermissionSource;
use Kcms\Features\Access\Domain\Extensions\SourceGrants;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\PositionView;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;

/**
 * The groups of the member linked to an account (ADR 036): the member
 * itself, its current status, and the positions it holds in the current
 * semester. Access adds the permissions administrators grant these
 * groups (PRD 005).
 */
final readonly class MemberPermissionSource implements PermissionSource
{
    public function __construct(
        private MembersFacade $members,
        private SemestersFacade $semesters,
        private Clock $clock,
    ) {}

    public function grantsFor(string $userId): SourceGrants
    {
        $member = $this->members->accountMember($userId);
        if (null === $member) {
            return new SourceGrants();
        }

        return new SourceGrants([], [
            new NamedGroup(MembersFacade::OWN_MEMBER_GROUP.$member->id, $member->name, 'Mitglied'),
            ...null === $member->status ? [] : [new NamedGroup('members.status:'.$member->status->id, $member->status->displayName, 'Status')],
            ...array_map(
                static fn (PositionView $position): NamedGroup => new NamedGroup('semesters.position:'.$position->id, $position->displayName, 'Funktion'),
                $this->semesters->positionsHeldOn($member->id, $this->clock->now()->format('Y-m-d')),
            ),
        ]);
    }
}
