<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Model;

/**
 * Every Verteiler with its rules, the choices of its members, and who was
 * added by hand, read at once.
 */
final readonly class Snapshot
{
    /**
     * @param list<DistributionList>             $lists   by name
     * @param array<string, array<string, bool>> $choices by list and member: whether the member joined or left
     * @param array<string, array<string, true>> $entries by list: the members added by hand
     */
    public function __construct(
        public array $lists,
        public array $choices,
        public array $entries,
    ) {}

    /**
     * The same with the member's choice for the list.
     */
    public function withChoice(string $listId, string $memberRef, bool $onList): self
    {
        $choices = $this->choices;
        $choices[$listId][$memberRef] = $onList;

        return new self($this->lists, $choices, $this->entries);
    }

    public function find(string $listId): ?DistributionList
    {
        return array_find($this->lists, static fn (DistributionList $list): bool => $list->id === $listId);
    }
}
