<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Access\Domain\Extensions\GrantsForFailure;
use Kcms\Features\Access\Domain\Extensions\NamedGroup;
use Kcms\Features\Access\Domain\Extensions\PermissionSource;
use Kcms\Features\Access\Domain\Extensions\SourceGrants;
use Kcms\Features\Members\Domain\PublicApi\AccountMemberFailure;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsHeldOnFailure;
use Kcms\Features\Semesters\Domain\PublicApi\PositionView;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;

/**
 * The groups of the member linked to an account (ADR 036): the member
 * itself, its current status, and the positions it holds today, which
 * during a semester handover includes the positions of the semester
 * before or after (PRD 005). Access adds the permissions administrators
 * grant these groups.
 */
final readonly class MemberPermissionSource implements PermissionSource
{
    public function __construct(
        private MembersFacade $members,
        private SemestersFacade $semesters,
        private Clock $clock,
    ) {}

    #[\NoDiscard]
    public function grantsFor(string $userId): GrantsForFailure|SourceGrants
    {
        $member = $this->members->accountMember($userId);
        if ($member instanceof AccountMemberFailure) {
            return match ($member) {
                AccountMemberFailure::NotLinked => new SourceGrants(),
                AccountMemberFailure::DatabaseFailed => GrantsForFailure::SourceFailed,
            };
        }

        $positions = $this->semesters->positionsHeldOn($member->id, $this->clock->now()->format('Y-m-d'));
        if ($positions instanceof PositionsHeldOnFailure) {
            return GrantsForFailure::SourceFailed;
        }

        return new SourceGrants([], [
            new NamedGroup(MembersFacade::OWN_MEMBER_GROUP.$member->id, $member->name, 'Mitglied'),
            ...null === $member->status ? [] : [new NamedGroup('members.status:'.$member->status->id, $member->status->displayName, 'Status')],
            ...array_map(
                static fn (PositionView $position): NamedGroup => new NamedGroup('semesters.position:'.$position->id, $position->displayName, 'Funktion'),
                $positions,
            ),
        ]);
    }
}
