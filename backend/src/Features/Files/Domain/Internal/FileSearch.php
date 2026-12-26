<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\TextMatching\PublicApi\LikePatterns;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Core\TextMatching\PublicApi\Score;
use Kcms\Core\TextMatching\PublicApi\TextNormalizer;
use Kcms\Core\TextMatching\PublicApi\WordMatch;
use Kcms\Features\Files\Domain\Extensions\NamesOfFailure;
use Kcms\Features\Files\Domain\Extensions\PersonNames;
use Kcms\Features\Files\Domain\Model\AuthorCondition;
use Kcms\Features\Files\Domain\Model\AuthorField;
use Kcms\Features\Files\Domain\Model\NameCondition;
use Kcms\Features\Files\Domain\Model\Node;
use Kcms\Features\Files\Domain\Model\NodeKind;
use Kcms\Features\Files\Domain\Model\NodeOrder;
use Kcms\Features\Files\Domain\Model\NodeSearch;
use Kcms\Features\Files\Domain\Model\NodeSearchPage;
use Kcms\Features\Files\Domain\Model\NodeSortField;
use Kcms\Features\Files\Domain\Model\TimeCondition;
use Kcms\Features\Files\Domain\Model\TimeField;
use Kcms\Features\Files\Domain\Model\WordCondition;
use Kcms\Features\Files\Domain\Ports\AuthorRefsFailure;
use Kcms\Features\Files\Domain\Ports\DirectoriesWithGrantsFailure;
use Kcms\Features\Files\Domain\Ports\NewestFileNamesFailure;
use Kcms\Features\Files\Domain\Ports\NodeStore;
use Kcms\Features\Files\Domain\Ports\SearchNodesFailure;
use Psr\Log\LoggerInterface;

/**
 * Searches files and directories along their paths (PRD 011, ADR 044).
 *
 * Once per search it loads every directory with its grants and builds
 * the ReadableTree, which decides access with PathAccess. One SQL query
 * then finds the nodes in readable directories where every word matches
 * the name or a folder name on the path, plus the filters. For relevance
 * it fetches the newest 200 matches and scores them here; a file found
 * only through its folders ranks below one whose own name matches. When
 * nothing matches and there is no phrase, it guesses among the names
 * of the newest files. Sorted by a field, it sorts and pages in SQL.
 */
final readonly class FileSearch
{
    /** The most rows the SQL pass of a relevance search scores (ADR 044). */
    public const int SCORED_ROWS = 200;

    /** How many newest names the guess pass compares (ADR 044). */
    public const int GUESS_NAMES = 5000;

    /** Below this many matches, the guess pass runs: only when nothing matches. */
    private const int FEW_MATCHES = 1;

    private const string UNKNOWN_PERSON = 'Unbekannt';

    /**
     * @param int $guessNames how many newest names the guess pass compares; tests lower it
     */
    public function __construct(
        private NodeStore $store,
        private PersonNames $personNames,
        private LoggerInterface $logger,
        private int $guessNames = self::GUESS_NAMES,
    ) {}

    #[\NoDiscard]
    public function search(FileCriteria $criteria, Principal $principal, bool $isManager): FileSearchResult|SearchFilesFailure
    {
        $directories = $this->store->directoriesWithGrants();
        if ($directories instanceof DirectoriesWithGrantsFailure) {
            return SearchFilesFailure::DatabaseFailed;
        }
        $tree = ReadableTree::build($directories, $principal, $isManager);
        $folderId = self::folderOf($criteria, $tree);
        $people = null;
        $search = $this->nodeSearch($criteria, $tree, $isManager, $people);
        if ($search instanceof SearchFilesFailure) {
            return $search;
        }
        if ($search->matchesNothing()) {
            return new FileSearchResult([], 0, $folderId);
        }
        $terms = self::terms($criteria);

        if (null !== $criteria->sort) {
            $refsByName = [];
            if (NodeSortField::Changer === $criteria->sort || NodeSortField::Creator === $criteria->sort) {
                $names = $this->authorNames($people);
                if ($names instanceof SearchFilesFailure) {
                    return $names;
                }
                $refsByName = array_keys($names);
                usort($refsByName, static fn (string $a, string $b): int => [TextNormalizer::normalize($names[$a] ?? ''), $a] <=> [TextNormalizer::normalize($names[$b] ?? ''), $b]);
            }
            $page = $this->store->searchNodes($search, new NodeOrder($criteria->sort, $criteria->descending, $refsByName), $criteria->offset, $criteria->limit);
            if ($page instanceof SearchNodesFailure) {
                return SearchFilesFailure::DatabaseFailed;
            }
            $hits = $this->hits($page->nodes, $terms, [], $tree, $people);

            return $hits instanceof SearchFilesFailure ? $hits : new FileSearchResult($hits, $page->total, $folderId);
        }

        $page = $this->store->searchNodes($search, new NodeOrder(), 0, self::SCORED_ROWS);
        if ($page instanceof SearchNodesFailure) {
            return SearchFilesFailure::DatabaseFailed;
        }
        $nodes = $page->nodes;
        $total = $page->total;
        $guesses = [];
        if ($page->total < self::FEW_MATCHES && [] === $criteria->phrases && [] !== $terms) {
            $guessed = $this->guesses($search, $criteria->words, $page);
            if ($guessed instanceof SearchFilesFailure) {
                return $guessed;
            }
            [$guessedNodes, $guesses] = $guessed;
            $nodes = [...$nodes, ...$guessedNodes];
            $total += count($guessedNodes);
        }
        $hits = $this->hits($nodes, $terms, $guesses, $tree, $people);
        if ($hits instanceof SearchFilesFailure) {
            return $hits;
        }
        usort($hits, static fn (FileSearchHit $a, FileSearchHit $b): int => $a->score->compare($b->score) ?: strcmp($a->node->id, $b->node->id));

        return new FileSearchResult(array_slice($hits, max(0, $criteria->offset), max(0, $criteria->limit)), $total, $folderId);
    }

    /**
     * The one readable folder the criteria name: a single folder filter
     * with a single value that names exactly one folder; otherwise null.
     */
    private static function folderOf(FileCriteria $criteria, ReadableTree $tree): ?string
    {
        if (1 !== count($criteria->folders) || $criteria->folders[0]->negated || 1 !== count($criteria->folders[0]->values)) {
            return null;
        }
        $ids = $tree->idsOfFolder($criteria->folders[0]->values[0]);

        return 1 === count($ids) ? $ids[0] : null;
    }

    /**
     * The search for the store; NodeSearch::nothing() if nothing can
     * match, such as when no folder has the name a filter asks for.
     *
     * @param null|array<string, string> $people the names of every author, once read
     */
    #[\NoDiscard]
    private function nodeSearch(FileCriteria $criteria, ReadableTree $tree, bool $isManager, ?array &$people): NodeSearch|SearchFilesFailure
    {
        // Managers read everything: no condition on the location unless a folder filter sets one.
        $parentIds = $isManager ? null : $tree->readableIds();
        $rootsMatch = true;
        foreach ($criteria->folders as $folder) {
            $named = [];
            foreach ($folder->values as $value) {
                array_push($named, ...$tree->idsOfFolder($value));
            }
            $below = $tree->idsBelow(array_values(array_unique($named)));
            if ($folder->negated) {
                $parentIds = array_values(array_diff($parentIds ?? $tree->readableIds(), $below));
            } else {
                $parentIds = array_values(array_intersect($parentIds ?? $tree->readableIds(), $below));
                $rootsMatch = false;
            }
        }
        $directoryIds = [];
        if (null !== $parentIds) {
            $parents = array_fill_keys($parentIds, true);
            // A directory matches itself only if the principal may read it, not just its parent.
            $directoryIds = array_values(array_filter($tree->readableIds(), static function (string $id) use ($tree, $parents, $rootsMatch): bool {
                $parent = $tree->parentOf($id);

                return null === $parent ? $rootsMatch : isset($parents[$parent]);
            }));
            if ([] === $parentIds && [] === $directoryIds) {
                return NodeSearch::nothing();
            }
        }

        $words = [];
        foreach (self::terms($criteria) as $term) {
            $words[] = new WordCondition(LikePatterns::contains($term), $tree->idsWhosePathMatches($term));
        }

        $names = [];
        foreach ($criteria->excluded as $excluded) {
            if ('' !== TextNormalizer::normalize($excluded)) {
                $names[] = new NameCondition(LikePatterns::contains($excluded), true);
            }
        }
        $kind = null;
        foreach ($criteria->formats as $format) {
            $patterns = [];
            foreach ($format->values as $extension) {
                $extension = ltrim(trim($extension), '.');
                if ('' !== $extension) {
                    $patterns[] = LikePatterns::endsWith('.'.$extension);
                }
            }
            if ([] === $patterns) {
                continue;
            }
            $names[] = new NameCondition($patterns, $format->negated);
            // Only files have extensions; a directory named like one is no match.
            $kind = $format->negated ? $kind : NodeKind::File;
        }

        $authors = [];
        foreach ([[AuthorField::Creator, $criteria->uploadedBy], [AuthorField::Changer, $criteria->changedBy]] as [$person, $terms]) {
            foreach ($terms as $term) {
                $refs = $this->refsNamed($term->values, $people);
                if ($refs instanceof SearchFilesFailure) {
                    return $refs;
                }
                if ([] !== $refs) {
                    $authors[] = new AuthorCondition($person, $refs, $term->negated);
                } elseif (!$term->negated) {
                    return NodeSearch::nothing();
                }
            }
        }

        $times = [];
        foreach ([[TimeField::Created, $criteria->uploaded], [TimeField::Updated, $criteria->changed]] as [$field, $ranges]) {
            foreach ($ranges as $range) {
                $from = null === $range->from ? null : self::startOfDay($range->from);
                $to = null === $range->to ? null : self::startOfDay($range->to);
                if (false === $from || false === $to) {
                    return SearchFilesFailure::InvalidDate;
                }
                $times[] = new TimeCondition($field, $from, $to?->modify('+1 day'));
            }
        }

        return new NodeSearch($parentIds, $directoryIds, $words, $names, $authors, $times, $kind);
    }

    /**
     * The guess pass (ADR 044): names of the newest nodes that meet the
     * filters and are close to the words, minus what the SQL pass found.
     *
     * @param list<string> $words
     *
     * @return array{list<Node>, array<string, WordMatch>}|SearchFilesFailure the guessed nodes, and their matches by ID
     */
    #[\NoDiscard]
    private function guesses(NodeSearch $search, array $words, NodeSearchPage $found): array|SearchFilesFailure
    {
        $unfiltered = $search->withoutWords();
        $names = $this->store->newestFileNames($unfiltered, $this->guessNames);
        if ($names instanceof NewestFileNamesFailure) {
            return SearchFilesFailure::DatabaseFailed;
        }
        $known = array_fill_keys(array_map(static fn (Node $node): string => $node->id, $found->nodes), true);
        $matches = [];
        foreach ($names as $id => $name) {
            if (isset($known[$id])) {
                continue;
            }
            $match = WordMatch::guess([$name], $words);
            if (null !== $match) {
                $matches[(string) $id] = $match;
            }
        }
        if ([] === $matches) {
            return [[], []];
        }
        $page = $this->store->searchNodes($unfiltered->onlyIds(array_keys($matches)), new NodeOrder(), 0, count($matches));
        if ($page instanceof SearchNodesFailure) {
            return SearchFilesFailure::DatabaseFailed;
        }

        return [$page->nodes, $matches];
    }

    /**
     * @param list<Node>                 $nodes
     * @param list<string>               $terms   the words and phrases
     * @param array<string, WordMatch>   $guesses the matches of guessed nodes by ID
     * @param null|array<string, string> $people  the names of every author, if read
     *
     * @return list<FileSearchHit>|SearchFilesFailure
     */
    #[\NoDiscard]
    private function hits(array $nodes, array $terms, array $guesses, ReadableTree $tree, ?array $people): array|SearchFilesFailure
    {
        $refs = array_values(array_unique(array_map(static fn (Node $node): string => $node->updatedBy, $nodes)));
        $names = [] === $refs ? [] : ($people ?? $this->personNames->namesOf($refs));
        if ($names instanceof NamesOfFailure) {
            $this->logger->error('Names of the people who changed files not read', ['failure' => $names]);

            return SearchFilesFailure::NamesFailed;
        }
        $hits = [];
        foreach ($nodes as $node) {
            $recency = $node->updatedAt->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s');
            [$score, $highlights] = self::scored($node->name->value(), $terms, $guesses[$node->id] ?? null, $recency);
            $hits[] = new FileSearchHit(
                $node,
                null === $node->parentId ? [] : $tree->pathNames($node->parentId),
                $score,
                $highlights,
                $names[$node->updatedBy] ?? self::UNKNOWN_PERSON,
            );
        }

        return $hits;
    }

    /**
     * How a name matched: by the words in it, or only through the folders
     * on its path, which ranks lower; a search without words ranks all
     * alike, newest first.
     *
     * @param list<string> $terms
     *
     * @return array{Score, list<array{int, int}>}
     */
    private static function scored(string $name, array $terms, ?WordMatch $guess, string $recency): array
    {
        if (null !== $guess) {
            return [$guess->score($recency), $guess->highlights];
        }
        if ([] === $terms) {
            return [new Score(MatchKind::AllWordStarts, 0, $recency), []];
        }
        $match = WordMatch::of([$name], $terms);
        if (null !== $match) {
            return [$match->score($recency), $match->highlights];
        }
        $inName = array_values(array_filter($terms, static fn (string $term): bool => null !== WordMatch::of([$name], [$term])));

        return [new Score(MatchKind::PathOnly, 0, $recency), [] === $inName ? [] : (WordMatch::of([$name], $inName)->highlights ?? [])];
    }

    /**
     * The accounts whose name matches one of the values: every word of a
     * value must match the name.
     *
     * @param list<string>               $values
     * @param null|array<string, string> $people the names of every author, once read
     *
     * @return list<string>|SearchFilesFailure
     */
    #[\NoDiscard]
    private function refsNamed(array $values, ?array &$people): array|SearchFilesFailure
    {
        $names = $this->authorNames($people);
        if ($names instanceof SearchFilesFailure) {
            return $names;
        }
        $refs = [];
        foreach ($values as $value) {
            $words = TextNormalizer::words($value);
            if ([] === $words) {
                continue;
            }
            foreach ($names as $ref => $name) {
                if (null !== WordMatch::of([$name], $words)) {
                    $refs[] = (string) $ref;
                }
            }
        }

        return array_values(array_unique($refs));
    }

    /**
     * The names of everyone who created or changed a node, read once per
     * search (ADR 044).
     *
     * @param null|array<string, string> $people where they are kept once read
     *
     * @return array<string, string>|SearchFilesFailure the name by account reference
     */
    #[\NoDiscard]
    private function authorNames(?array &$people): array|SearchFilesFailure
    {
        if (null !== $people) {
            return $people;
        }
        $refs = $this->store->authorRefs();
        if ($refs instanceof AuthorRefsFailure) {
            return SearchFilesFailure::DatabaseFailed;
        }
        $names = [] === $refs ? [] : $this->personNames->namesOf($refs);
        if ($names instanceof NamesOfFailure) {
            $this->logger->error('Names of the people who changed files not read', ['failure' => $names]);

            return SearchFilesFailure::NamesFailed;
        }

        return $people = $names;
    }

    /**
     * The words and phrases that must match, without those that normalize
     * to nothing, such as a lone hyphen.
     *
     * @return list<string>
     */
    private static function terms(FileCriteria $criteria): array
    {
        return array_values(array_filter([...$criteria->words, ...$criteria->phrases], static fn (string $term): bool => '' !== TextNormalizer::normalize($term)));
    }

    /**
     * The start of the day in the time zone of the instance, or false if
     * the text is no valid day.
     */
    private static function startOfDay(string $day): \DateTimeImmutable|false
    {
        $start = \DateTimeImmutable::createFromFormat('!Y-m-d', $day, InstanceTimeZone::zone());

        return false !== $start && $start->format('Y-m-d') === $day ? $start : false;
    }
}
