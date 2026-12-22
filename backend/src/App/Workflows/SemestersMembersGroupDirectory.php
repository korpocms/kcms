<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DescribeGroupsFailure;
use Kcms\Core\Security\PublicApi\DirectoryGroup;
use Kcms\Core\Security\PublicApi\GroupDirectory;
use Kcms\Core\Security\PublicApi\SearchGroupsFailure;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\StatusGroupsDenied;
use Kcms\Features\Members\Domain\PublicApi\StatusGroupsFailure;
use Kcms\Features\Members\Domain\PublicApi\StatusGroupsUnavailable;
use Kcms\Features\Members\Domain\PublicApi\StatusView;
use Kcms\Features\Semesters\Domain\PublicApi\PositionGroupsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\PositionGroupsFailure;
use Kcms\Features\Semesters\Domain\PublicApi\PositionGroupsUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\PositionView;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;

/**
 * The groups of the Semesters and Members features (ADR 036): the
 * positions, as semesters.position:<id>, and the statuses, as
 * members.status:<id>. Every logged-in user may read them, without a
 * permission of either feature, so a feature that grants access lets
 * whoever edits its grants pick groups; an anonymous caller is denied.
 * Positions are archived, never deleted: search leaves archived ones
 * out, describe includes them.
 */
final readonly class SemestersMembersGroupDirectory implements GroupDirectory
{
    private const string POSITION_GROUP = 'semesters.position:';

    private const string STATUS_GROUP = 'members.status:';

    public function __construct(
        private SemestersFacade $semesters,
        private MembersFacade $members,
    ) {}

    #[\NoDiscard]
    public function search(string $query, int $limit): array|SearchGroupsFailure
    {
        $groups = $this->groups(true, true);
        if (!is_array($groups)) {
            return match ($groups) {
                DescribeGroupsFailure::Denied => SearchGroupsFailure::Denied,
                DescribeGroupsFailure::Failed => SearchGroupsFailure::Failed,
            };
        }
        $query = trim($query);
        $found = array_values(array_filter(
            $groups,
            static fn (DirectoryGroup $group): bool => !$group->archived && ('' === $query || false !== mb_stripos($group->name, $query)),
        ));
        usort($found, static fn (DirectoryGroup $a, DirectoryGroup $b): int => [mb_strtolower($a->name), $a->ref] <=> [mb_strtolower($b->name), $b->ref]);

        return array_slice($found, 0, max(0, $limit));
    }

    #[\NoDiscard]
    public function describe(array $refs): array|DescribeGroupsFailure
    {
        $positions = [] !== array_filter($refs, static fn (string $ref): bool => str_starts_with($ref, self::POSITION_GROUP));
        $statuses = [] !== array_filter($refs, static fn (string $ref): bool => str_starts_with($ref, self::STATUS_GROUP));
        if (!$positions && !$statuses) {
            return [];
        }
        $groups = $this->groups($positions, $statuses);
        if (!is_array($groups)) {
            return $groups;
        }
        $wanted = array_flip($refs);
        $described = [];
        foreach ($groups as $group) {
            if (isset($wanted[$group->ref])) {
                $described[$group->ref] = $group;
            }
        }

        return $described;
    }

    /**
     * The positions and statuses as groups, archived positions included,
     * for describe() and, with its failure mapped, for search().
     *
     * @return DescribeGroupsFailure|list<DirectoryGroup>
     */
    #[\NoDiscard]
    private function groups(bool $positions, bool $statuses): array|DescribeGroupsFailure
    {
        $groups = [];
        if ($positions) {
            $views = $this->semesters->positionGroups();
            if ($views instanceof PositionGroupsFailure) {
                return match (true) {
                    $views instanceof PositionGroupsDenied => DescribeGroupsFailure::Denied,
                    $views instanceof PositionGroupsUnavailable => DescribeGroupsFailure::Failed,
                };
            }
            $groups = array_map(
                static fn (PositionView $position): DirectoryGroup => new DirectoryGroup(self::POSITION_GROUP.$position->id, $position->displayName, 'Funktion', $position->isArchived),
                $views,
            );
        }
        if ($statuses) {
            $views = $this->members->statusGroups();
            if ($views instanceof StatusGroupsFailure) {
                return match (true) {
                    $views instanceof StatusGroupsDenied => DescribeGroupsFailure::Denied,
                    $views instanceof StatusGroupsUnavailable => DescribeGroupsFailure::Failed,
                };
            }
            $groups = [...$groups, ...array_map(
                static fn (StatusView $status): DirectoryGroup => new DirectoryGroup(self::STATUS_GROUP.$status->id, $status->displayName, 'Status', false),
                $views,
            )];
        }

        return $groups;
    }
}
