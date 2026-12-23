<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * The statuses a searched member has today, by name as the query
 * language writes them (`status:Fux`, `status:"Alter Herr"`), compared
 * ignoring case and accents. With none, members without a status match
 * too; the names keiner and none mean the same unless a status has that
 * name. An unknown name matches no one. Negated, members with none of
 * the statuses match (`-status:Fux`). Without names and none, the status
 * does not matter.
 */
final readonly class MemberStatusFilter
{
    /**
     * @param list<string> $names
     */
    public function __construct(
        public array $names = [],
        public bool $none = false,
        public bool $negated = false,
    ) {}
}
