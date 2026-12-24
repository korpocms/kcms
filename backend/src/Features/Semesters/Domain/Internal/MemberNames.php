<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Core\TextMatching\PublicApi\TextNormalizer;
use Kcms\Core\TextMatching\PublicApi\WordMatch;
use Kcms\Features\Semesters\Domain\Extensions\DirectoryMember;

/**
 * The names of the members from the MemberDirectory, for an assignment
 * search: which members a text matches, and each member's name and rank
 * in the directory's display order.
 */
final readonly class MemberNames
{
    /** @var array<string, string> the name by member ID */
    private array $names;

    /** @var array<string, string> the normalized name by member ID */
    private array $normalized;

    /** @var array<string, int> the position in display order by member ID */
    private array $ranks;

    /**
     * @param list<DirectoryMember> $members in display order
     */
    public function __construct(array $members)
    {
        $names = [];
        $normalized = [];
        $ranks = [];
        foreach ($members as $rank => $member) {
            $names[$member->id] = $member->name;
            $normalized[$member->id] = TextNormalizer::normalize($member->name);
            $ranks[$member->id] = $rank;
        }
        $this->names = $names;
        $this->normalized = $normalized;
        $this->ranks = $ranks;
    }

    /**
     * The member's name, or an empty string if the directory does not know
     * them.
     */
    public function nameOf(string $memberId): string
    {
        return $this->names[$memberId] ?? '';
    }

    /**
     * The member's position in display order; members the directory does
     * not know come last.
     */
    public function rankOf(string $memberId): int
    {
        return $this->ranks[$memberId] ?? PHP_INT_MAX;
    }

    /**
     * The members whose name contains the text, as the SQL pass compares
     * names.
     *
     * @return list<string>
     */
    public function containing(string $text): array
    {
        $needle = TextNormalizer::normalize($text);
        if ('' === $needle) {
            return [];
        }

        return array_keys(array_filter($this->normalized, static fn (string $name): bool => str_contains($name, $needle)));
    }

    /**
     * The members with a word of their name starting with the text; a text
     * with spaces must start a word as a whole.
     *
     * @return list<string>
     */
    public function startingWith(string $text): array
    {
        return array_keys(array_filter($this->names, static fn (string $name): bool => self::startsWords($name, [$text])));
    }

    /**
     * The members a member filter names: for each value, those whose name
     * has words starting with all of the value's words, in any order, or,
     * if no name has, those close to it or sounding like it.
     *
     * @param list<string> $values
     *
     * @return list<string>
     */
    public function named(array $values): array
    {
        $ids = [];
        foreach ($values as $value) {
            $words = TextNormalizer::words($value);
            if ([] === $words) {
                continue;
            }
            $found = array_keys(array_filter($this->names, static fn (string $name): bool => self::startsWords($name, $words)));
            if ([] === $found) {
                $found = array_keys(array_filter($this->names, static fn (string $name): bool => null !== WordMatch::guess([$name], $words, true)));
            }
            array_push($ids, ...$found);
        }

        return array_values(array_unique($ids));
    }

    /**
     * @param list<string> $words
     */
    private static function startsWords(string $name, array $words): bool
    {
        $match = WordMatch::of([$name], $words);

        return null !== $match && MatchKind::AllContained !== $match->kind;
    }
}
