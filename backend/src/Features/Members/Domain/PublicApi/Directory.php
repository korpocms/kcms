<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * The people of the association with the statuses they refer to. Those
 * who left or died are included only for callers who may view members.
 */
final readonly class Directory
{
    /**
     * @param list<DirectoryPerson> $people   ordered by last and first name
     * @param list<StatusView>      $statuses ordered by sort order
     */
    public function __construct(
        public array $people,
        public array $statuses,
        public bool $includesFormer,
    ) {}
}
