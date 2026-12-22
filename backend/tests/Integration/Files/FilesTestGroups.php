<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Files;

use Kcms\Core\Security\PublicApi\DirectoryGroup;
use Kcms\Core\Security\PublicApi\GroupDirectory;

/**
 * The positions and statuses the Files tests grant, without the Semesters
 * and Members features: Altsenior is archived, every other reference is
 * unknown.
 *
 * @internal
 */
final class FilesTestGroups implements GroupDirectory
{
    public function search(string $query, int $limit): array
    {
        return array_slice(array_values(array_filter(self::groups(), static fn (DirectoryGroup $group): bool => !$group->archived && false !== mb_stripos($group->name, $query))), 0, $limit);
    }

    public function describe(array $refs): array
    {
        return array_intersect_key(self::groups(), array_flip($refs));
    }

    /**
     * @return array<string, DirectoryGroup>
     */
    private static function groups(): array
    {
        $groups = [
            new DirectoryGroup('semesters.position:senior', 'Senior', 'Funktion', false),
            new DirectoryGroup('semesters.position:bierwart', 'Bierwart', 'Funktion', false),
            new DirectoryGroup('semesters.position:kassenwart', 'Kassenwart', 'Funktion', false),
            new DirectoryGroup('semesters.position:altsenior', 'Altsenior', 'Funktion', true),
            new DirectoryGroup('members.status:bursch', 'Bursch', 'Status', false),
            new DirectoryGroup('members.status:fux', 'Fux', 'Status', false),
        ];

        return array_combine(array_map(static fn (DirectoryGroup $group): string => $group->ref, $groups), $groups);
    }
}
