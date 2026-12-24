<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * The order of a node search. Without a field the newest change comes
 * first, which is how the SQL pass of a relevance search picks its rows
 * (ADR 044).
 */
final readonly class NodeOrder
{
    /**
     * @param null|NodeSortField $field          null for the newest change first
     * @param list<string>       $userRefsByName for sorting by a person: the accounts in the order of their names
     */
    public function __construct(
        public ?NodeSortField $field = null,
        public bool $descending = false,
        public array $userRefsByName = [],
    ) {}
}
