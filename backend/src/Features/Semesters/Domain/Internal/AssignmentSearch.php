<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Core\TextMatching\PublicApi\NameResolver;
use Kcms\Core\TextMatching\PublicApi\Score;
use Kcms\Core\TextMatching\PublicApi\WordMatch;
use Kcms\Features\Semesters\Domain\Extensions\MemberDirectory;
use Kcms\Features\Semesters\Domain\Extensions\MembersDenied;
use Kcms\Features\Semesters\Domain\Extensions\MembersFailure;
use Kcms\Features\Semesters\Domain\Extensions\MembersUnavailable;
use Kcms\Features\Semesters\Domain\Model\Assignment;
use Kcms\Features\Semesters\Domain\Model\AssignmentCriteria;
use Kcms\Features\Semesters\Domain\Model\AssignmentOrder;
use Kcms\Features\Semesters\Domain\Model\AssignmentSearchQuery;
use Kcms\Features\Semesters\Domain\Model\AssignmentText;
use Kcms\Features\Semesters\Domain\Model\Position;
use Kcms\Features\Semesters\Domain\Model\Semester;
use Kcms\Features\Semesters\Domain\Model\SemesterText;
use Kcms\Features\Semesters\Domain\Model\ValueFilter;
use Kcms\Features\Semesters\Domain\Ports\CountAssignmentsFailure;
use Kcms\Features\Semesters\Domain\Ports\SearchAssignmentsFailure as StoreSearchAssignmentsFailure;
use Kcms\Features\Semesters\Domain\Ports\SemesterStore;

/**
 * Searches who held which position in which semester (PRD 011, ADR 044).
 *
 * The store does not know member names, so they are matched here against
 * the MemberDirectory and passed to SQL as member references: a free word
 * matches the members whose name contains it, an excluded text those
 * whose name has a word starting with it, and a member filter those whose
 * name has words starting with all of the value's words, or, if none
 * has, those whose name is close to it or sounds like it (Kölner
 * Phonetik).
 *
 * SQL filters; the scores and highlights come from WordMatch. Sorted by
 * relevance, only the newest RELEVANCE_ROWS matches are ranked; sorted by
 * member, only the newest MEMBER_ROWS. When no assignment matches and
 * the query has no phrase, close names are offered as guesses; member
 * names also by how they sound.
 */
final readonly class AssignmentSearch
{
    /** The most matches ranked by relevance (ADR 044). */
    private const int RELEVANCE_ROWS = 200;

    /** The most matches sorted by member name, which SQL does not know. */
    private const int MEMBER_ROWS = 5000;

    /** Fewer matches than this add guesses (ADR 044). */
    private const int GUESS_BELOW = 1;

    /** The most assignments the guess pass compares, newest first. */
    private const int GUESS_CANDIDATES = 1000;

    /** The largest page. */
    private const int MAX_LIMIT = 100;

    public function __construct(
        private SemesterStore $store,
        private MemberDirectory $members,
    ) {}

    #[\NoDiscard]
    public function search(AssignmentSearchQuery $query): FoundAssignments|SearchAssignmentsFailure
    {
        $members = $this->members->members();
        if ($members instanceof MembersFailure) {
            return match (true) {
                $members instanceof MembersDenied => new SearchAssignmentsDenied($members->principalIsAnonymous),
                $members instanceof MembersUnavailable => SearchAssignmentsUnavailable::MembersUnavailable,
            };
        }
        $names = new MemberNames($members);
        $semesters = [] === $query->semesters ? [] : $this->store->semesters();
        $positions = [] === $query->positions ? [] : $this->store->positions();
        if (!is_array($semesters) || !is_array($positions)) {
            return SearchAssignmentsUnavailable::DatabaseFailed;
        }
        $offset = max(0, $query->offset);
        $limit = max(1, min(self::MAX_LIMIT, $query->limit));
        $texts = self::texts([...$query->words, ...$query->phrases]);
        $criteria = new AssignmentCriteria(
            [
                ...array_map(static fn (string $word): AssignmentText => new AssignmentText($word, $names->containing($word), SemesterSpellings::included($word)), self::texts($query->words)),
                ...array_map(static fn (string $phrase): AssignmentText => new AssignmentText($phrase, $names->containing($phrase), new SemesterText([], [$phrase])), self::texts($query->phrases)),
            ],
            array_map(static fn (string $text): AssignmentText => new AssignmentText($text, $names->startingWith($text), SemesterSpellings::excluded($text)), self::texts($query->excluded)),
            array_map(static fn (ValueFilter $filter): ValueFilter => new ValueFilter($names->named($filter->values), $filter->negated), $query->members),
            array_map(static fn (ValueFilter $filter): ValueFilter => new ValueFilter(self::named(array_map(SemesterSpellings::canonical(...), $filter->values), $semesters, static fn (Semester $semester): array => SemesterSpellings::writings($semester->displayName)), $filter->negated), $query->semesters),
            array_map(static fn (ValueFilter $filter): ValueFilter => new ValueFilter(self::named($filter->values, $positions, static fn (Position $position): array => [$position->displayName, $position->abbreviation ?? '']), $filter->negated), $query->positions),
            $query->isCharge,
            $query->discharged,
            $query->starts,
        );
        $total = $this->store->countAssignments($criteria);
        if ($total instanceof CountAssignmentsFailure) {
            return SearchAssignmentsUnavailable::DatabaseFailed;
        }
        $order = AssignmentOrder::Relevance === $query->order && [] === $texts ? AssignmentOrder::Semester : $query->order;
        $descending = AssignmentOrder::Relevance === $query->order || $query->descending;

        if ([] !== $texts && $total < self::GUESS_BELOW && [] === $query->phrases) {
            $found = $this->withGuesses($criteria, $texts, $names);
            if ($found instanceof SearchAssignmentsFailure) {
                return $found;
            }
            usort($found, self::comparator($order, $descending, $names));

            return new FoundAssignments(array_slice($found, $offset, $limit), count($found));
        }

        if (AssignmentOrder::Relevance === $order || AssignmentOrder::Member === $order) {
            $rows = $this->store->searchAssignments($criteria, AssignmentOrder::Semester, true, 0, AssignmentOrder::Member === $order ? self::MEMBER_ROWS : self::RELEVANCE_ROWS);
            if ($rows instanceof StoreSearchAssignmentsFailure) {
                return SearchAssignmentsUnavailable::DatabaseFailed;
            }
            $found = array_map(static fn (array $row): FoundAssignment => self::matched($row, $texts, $names), $rows);
            usort($found, self::comparator($order, $descending, $names));

            return new FoundAssignments(array_slice($found, $offset, $limit), $total);
        }

        $rows = $this->store->searchAssignments($criteria, $order, $descending, $offset, $limit);

        return $rows instanceof StoreSearchAssignmentsFailure ? SearchAssignmentsUnavailable::DatabaseFailed : new FoundAssignments(
            array_map(static fn (array $row): FoundAssignment => self::matched($row, $texts, $names), $rows),
            $total,
        );
    }

    /**
     * The IDs of the semesters or positions the values name, each by the
     * levels of NameResolver.
     *
     * @template T of Semester|Position
     *
     * @param list<string>              $values
     * @param list<T>                   $known
     * @param callable(T): list<string> $spellingsOf
     *
     * @return list<string>
     */
    private static function named(array $values, array $known, callable $spellingsOf): array
    {
        $ids = [];
        foreach ($values as $value) {
            foreach (NameResolver::resolve($value, $known, $spellingsOf) as $found) {
                $ids[] = $found->id;
            }
        }

        return array_values(array_unique($ids));
    }

    /**
     * The few assignments that match, then the guesses among the others
     * that meet the filters.
     *
     * @param list<string> $words
     *
     * @return list<FoundAssignment>|SearchAssignmentsFailure
     */
    #[\NoDiscard]
    private function withGuesses(AssignmentCriteria $criteria, array $words, MemberNames $names): array|SearchAssignmentsFailure
    {
        $matches = $this->store->searchAssignments($criteria, AssignmentOrder::Semester, true, 0, self::GUESS_BELOW);
        $others = new AssignmentCriteria([], $criteria->excluded, $criteria->memberRefs, $criteria->semesters, $criteria->positions, $criteria->isCharge, $criteria->discharged, $criteria->starts);
        $candidates = $this->store->searchAssignments($others, AssignmentOrder::Semester, true, 0, self::GUESS_CANDIDATES);
        if ($matches instanceof StoreSearchAssignmentsFailure || $candidates instanceof StoreSearchAssignmentsFailure) {
            return SearchAssignmentsUnavailable::DatabaseFailed;
        }
        $found = [];
        $matched = [];
        foreach ($matches as $row) {
            $found[] = self::matched($row, $words, $names);
            $matched[self::key($row)] = true;
        }
        foreach ($candidates as $row) {
            if (!isset($matched[self::key($row)])) {
                $guess = self::guessed($row, $words, $names);
                if (null !== $guess) {
                    $found[] = $guess;
                }
            }
        }

        return $found;
    }

    /**
     * The assignment the SQL pass found, scored. Without texts it has no
     * score. The best of the three matches with the position's, the
     * semester's, and the member's name first counts, so a query equal to
     * any of them is exact.
     *
     * @param array{Semester, Position, Assignment} $row
     * @param list<string>                          $texts
     */
    private static function matched(array $row, array $texts, MemberNames $names): FoundAssignment
    {
        [$semester, $position, $assignment] = $row;
        $member = $names->nameOf($assignment->memberId);
        if ([] === $texts) {
            return new FoundAssignment($semester, $position, $assignment, $member, null);
        }
        $abbreviation = $position->abbreviation ?? '';
        // Scored in the semester name's spelling, so "Winter" ranks a match on "WS" like one on "Winter".
        $texts = array_map(static fn (string $text): string => SemesterSpellings::inName($semester->displayName, $text), $texts);
        $byPosition = WordMatch::of([$position->displayName, $abbreviation, $semester->displayName, $member], $texts);
        $bySemester = WordMatch::of([$semester->displayName, $position->displayName, $abbreviation, $member], $texts);
        $byMember = WordMatch::of([$member, $position->displayName, $abbreviation, $semester->displayName], $texts);
        $score = new Score(MatchKind::AllContained, 0, $semester->startsOn);
        foreach ([$byPosition, $bySemester, $byMember] as $match) {
            if (null !== $match && $match->score($semester->startsOn)->compare($score) < 0) {
                $score = $match->score($semester->startsOn);
            }
        }

        return new FoundAssignment(
            $semester,
            $position,
            $assignment,
            $member,
            $score,
            $byPosition->highlights ?? [],
            $bySemester->highlights ?? [],
            $byMember->highlights ?? [],
        );
    }

    /**
     * The assignment as a guess, or null if a word is not close to any of
     * its names. Member names also match by how they sound.
     *
     * @param array{Semester, Position, Assignment} $row
     * @param list<string>                          $words
     */
    private static function guessed(array $row, array $words, MemberNames $names): ?FoundAssignment
    {
        [$semester, $position, $assignment] = $row;
        $member = $names->nameOf($assignment->memberId);
        $abbreviation = $position->abbreviation ?? '';
        $byPosition = WordMatch::guess([$position->displayName, $abbreviation, $semester->displayName, $member], $words);
        if (null === $byPosition) {
            $bySound = WordMatch::guess([$member], $words, true);

            return null === $bySound ? null : new FoundAssignment($semester, $position, $assignment, $member, $bySound->score($semester->startsOn), [], [], $bySound->highlights);
        }

        return new FoundAssignment(
            $semester,
            $position,
            $assignment,
            $member,
            $byPosition->score($semester->startsOn),
            $byPosition->highlights,
            WordMatch::guess([$semester->displayName, $position->displayName, $abbreviation, $member], $words)->highlights ?? [],
            WordMatch::guess([$member, $position->displayName, $abbreviation, $semester->displayName], $words)->highlights ?? [],
        );
    }

    /**
     * Orders found assignments in PHP. usort() is stable, so ties keep the
     * store's order: newest semester, then position.
     *
     * @return \Closure(FoundAssignment, FoundAssignment): int
     */
    private static function comparator(AssignmentOrder $order, bool $descending, MemberNames $names): \Closure
    {
        $sign = $descending ? -1 : 1;

        return match ($order) {
            AssignmentOrder::Relevance => static fn (FoundAssignment $a, FoundAssignment $b): int => self::scoreOf($a)->compare(self::scoreOf($b)),
            AssignmentOrder::Semester => static fn (FoundAssignment $a, FoundAssignment $b): int => $sign * strcmp($a->semester->startsOn, $b->semester->startsOn),
            AssignmentOrder::Position => static fn (FoundAssignment $a, FoundAssignment $b): int => $sign * ($a->position->sortOrder <=> $b->position->sortOrder ?: strcmp($a->position->displayName, $b->position->displayName)),
            AssignmentOrder::Member => static fn (FoundAssignment $a, FoundAssignment $b): int => $sign * ($names->rankOf($a->assignment->memberId) <=> $names->rankOf($b->assignment->memberId)),
        };
    }

    private static function scoreOf(FoundAssignment $found): Score
    {
        return $found->score ?? new Score(MatchKind::Guess, PHP_INT_MAX);
    }

    /**
     * @param array{Semester, Position, Assignment} $row
     */
    private static function key(array $row): string
    {
        return $row[0]->id."\n".$row[2]->positionId."\n".$row[2]->memberId;
    }

    /**
     * The texts without surrounding spaces, empty ones dropped.
     *
     * @param list<string> $texts
     *
     * @return list<string>
     */
    private static function texts(array $texts): array
    {
        return array_values(array_filter(array_map(trim(...), $texts), static fn (string $text): bool => '' !== $text));
    }
}
