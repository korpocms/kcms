<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * What a search of files and directories filters by, as the domain
 * decided it (ADR 044): the readable directories files must lie in and
 * the readable directories that may match themselves, the words, and the
 * filters. Every condition must hold.
 */
final readonly class NodeSearch
{
    /**
     * @param null|list<string>     $parentIds    the directories whose files may match; null for every node
     * @param list<string>          $directoryIds with parentIds, the directories that may match themselves
     * @param list<WordCondition>   $words
     * @param list<NameCondition>   $names        excluded words and formats
     * @param list<AuthorCondition> $authors
     * @param list<TimeCondition>   $times
     * @param null|list<string>     $ids          null for any node
     */
    public function __construct(
        public ?array $parentIds,
        public array $directoryIds = [],
        public array $words = [],
        public array $names = [],
        public array $authors = [],
        public array $times = [],
        public ?NodeKind $kind = null,
        public ?array $ids = null,
    ) {}

    /**
     * A search that matches no node, such as when a filter names a folder
     * the principal may not read.
     */
    public static function nothing(): self
    {
        return new self([], []);
    }

    /**
     * Whether no node can match, because no directory is left.
     */
    public function matchesNothing(): bool
    {
        return [] === $this->parentIds && [] === $this->directoryIds;
    }

    /**
     * The same search without its words, for the guess pass.
     */
    public function withoutWords(): self
    {
        return new self($this->parentIds, $this->directoryIds, [], $this->names, $this->authors, $this->times, $this->kind, $this->ids);
    }

    /**
     * The same search restricted to these nodes.
     *
     * @param list<string> $ids
     */
    public function onlyIds(array $ids): self
    {
        return new self($this->parentIds, $this->directoryIds, $this->words, $this->names, $this->authors, $this->times, $this->kind, $ids);
    }
}
