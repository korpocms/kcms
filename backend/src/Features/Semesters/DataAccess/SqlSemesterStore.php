<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Core\TextMatching\PublicApi\LikePatterns;
use Kcms\Features\Semesters\Domain\Model\Assignment;
use Kcms\Features\Semesters\Domain\Model\AssignmentCriteria;
use Kcms\Features\Semesters\Domain\Model\AssignmentOrder;
use Kcms\Features\Semesters\Domain\Model\AssignmentText;
use Kcms\Features\Semesters\Domain\Model\DayRange;
use Kcms\Features\Semesters\Domain\Model\HandoverPeriod;
use Kcms\Features\Semesters\Domain\Model\ParseHandoverPeriodFailure;
use Kcms\Features\Semesters\Domain\Model\Position;
use Kcms\Features\Semesters\Domain\Model\Semester;
use Kcms\Features\Semesters\Domain\Model\SemesterCriteria;
use Kcms\Features\Semesters\Domain\Model\SemesterText;
use Kcms\Features\Semesters\Domain\Ports\AddAssignmentFailure;
use Kcms\Features\Semesters\Domain\Ports\AssignmentsFailure;
use Kcms\Features\Semesters\Domain\Ports\CountAssignmentsFailure;
use Kcms\Features\Semesters\Domain\Ports\CountSemestersFailure;
use Kcms\Features\Semesters\Domain\Ports\DeletePositionFailure;
use Kcms\Features\Semesters\Domain\Ports\DeleteSemesterFailure;
use Kcms\Features\Semesters\Domain\Ports\FindPositionFailure;
use Kcms\Features\Semesters\Domain\Ports\FindSemesterFailure;
use Kcms\Features\Semesters\Domain\Ports\HandoverDaysFailure;
use Kcms\Features\Semesters\Domain\Ports\HasAssignmentsFailure;
use Kcms\Features\Semesters\Domain\Ports\HasSemesterStartingOnFailure;
use Kcms\Features\Semesters\Domain\Ports\NextPositionSortOrderFailure;
use Kcms\Features\Semesters\Domain\Ports\PositionHoldersBetweenFailure;
use Kcms\Features\Semesters\Domain\Ports\PositionsFailure;
use Kcms\Features\Semesters\Domain\Ports\PositionsHeldBetweenFailure;
use Kcms\Features\Semesters\Domain\Ports\PositionsOfMemberFailure;
use Kcms\Features\Semesters\Domain\Ports\RemoveAssignmentFailure;
use Kcms\Features\Semesters\Domain\Ports\ReorderPositionsFailure;
use Kcms\Features\Semesters\Domain\Ports\SaveHandoverDaysFailure;
use Kcms\Features\Semesters\Domain\Ports\SavePositionFailure;
use Kcms\Features\Semesters\Domain\Ports\SaveSemesterFailure;
use Kcms\Features\Semesters\Domain\Ports\SearchAssignmentsFailure;
use Kcms\Features\Semesters\Domain\Ports\SearchSemestersFailure;
use Kcms\Features\Semesters\Domain\Ports\SemestersFailure;
use Kcms\Features\Semesters\Domain\Ports\SemesterStore;
use Kcms\Features\Semesters\Domain\Ports\SetDischargedFailure;
use Psr\Log\LoggerInterface;

/**
 * The tables of the Semesters feature, read and written with plain SQL.
 *
 * A failed statement is logged here, with the details the failures leave
 * out.
 *
 * A semester stores only its start; it lasts until the next semester
 * starts. For one semester the unique index on starts_on finds that start
 * with one seek; for many, LEAD() finds it in one pass, since MariaDB runs
 * a subquery per row as an index scan (ADR 045 benchmark).
 */
final readonly class SqlSemesterStore implements SemesterStore
{
    /** The columns of one semester with the start of the next one, for semesterOf(). */
    private const string SEMESTER_COLUMNS = 's.id, s.display_name, s.starts_on,
        (SELECT MIN(n.starts_on) FROM semesters_semester n WHERE n.starts_on > s.starts_on) AS next_starts_on';

    /** Every semester with the start of the next one, as a table to filter by its end or join. */
    private const string SEMESTERS_WITH_NEXT = 'SELECT id, display_name, starts_on,
        LEAD(starts_on) OVER (ORDER BY starts_on) AS next_starts_on FROM semesters_semester';

    /** The tables of an assignment search: s, with next_starts_on, p, and a. */
    private const string ASSIGNMENT_TABLES = 'FROM semesters_assignment a
        JOIN semesters_position p ON p.id = a.position_id
        JOIN ('.self::SEMESTERS_WITH_NEXT.') s ON s.id = a.semester_id';

    /**
     * The positions p held by an assignment a in a semester that shares a
     * day with a range. Parameters: the last day, then the first day. A
     * semester shares a day with the range when it starts by the last day
     * and no other semester starts after it by the first day, which would
     * end it before the range.
     */
    private const string HELD_BETWEEN = 'FROM semesters_position p
        JOIN semesters_assignment a ON a.position_id = p.id
        JOIN semesters_semester s ON s.id = a.semester_id
        WHERE s.starts_on <= ?
        AND NOT EXISTS (SELECT 1 FROM semesters_semester n WHERE n.starts_on > s.starts_on AND n.starts_on <= ?)';

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function semesters(): array|SemestersFailure
    {
        $rows = $this->fetchAll('Semesters not read', 'SELECT * FROM ('.self::SEMESTERS_WITH_NEXT.') s ORDER BY s.starts_on DESC');

        return null === $rows ? SemestersFailure::DatabaseFailed : array_map(self::semesterOf(...), $rows);
    }

    #[\NoDiscard]
    public function findSemester(string $id): FindSemesterFailure|Semester
    {
        $rows = $this->fetchAll('Semester not read', 'SELECT '.self::SEMESTER_COLUMNS.' FROM semesters_semester s WHERE s.id = ?', [$id]);

        return match (true) {
            null === $rows => FindSemesterFailure::DatabaseFailed,
            [] === $rows => FindSemesterFailure::NotFound,
            default => self::semesterOf($rows[0]),
        };
    }

    #[\NoDiscard]
    public function hasSemesterStartingOn(string $startsOn, ?string $excludedId): bool|HasSemesterStartingOnFailure
    {
        $rows = $this->fetchAll(
            'Semesters not read',
            'SELECT 1 FROM semesters_semester WHERE starts_on = ? AND id <> ? LIMIT 1',
            [$startsOn, $excludedId ?? ''],
        );

        return null === $rows ? HasSemesterStartingOnFailure::DatabaseFailed : [] !== $rows;
    }

    #[\NoDiscard]
    public function saveSemester(Semester $semester): ?SaveSemesterFailure
    {
        // Not ON DUPLICATE KEY UPDATE: a start taken by another semester
        // would update that one instead of failing.
        $saved = $this->execute(
            'Semester not saved',
            'UPDATE semesters_semester SET display_name = ?, starts_on = ? WHERE id = ?',
            [$semester->displayName, $semester->startsOn, $semester->id],
        ) && $this->execute(
            'Semester not saved',
            'INSERT INTO semesters_semester (id, display_name, starts_on)
            SELECT ?, ?, ? FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM semesters_semester WHERE id = ?)',
            [$semester->id, $semester->displayName, $semester->startsOn, $semester->id],
        );

        return $saved ? null : SaveSemesterFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function deleteSemester(string $id): ?DeleteSemesterFailure
    {
        return $this->execute('Semester not deleted', 'DELETE FROM semesters_semester WHERE id = ?', [$id]) ? null : DeleteSemesterFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function positions(): array|PositionsFailure
    {
        $rows = $this->fetchAll('Positions not read', 'SELECT * FROM semesters_position ORDER BY is_archived, IF(is_archived = 1, 0, sort_order), display_name, id');

        return null === $rows ? PositionsFailure::DatabaseFailed : array_map(self::positionOf(...), $rows);
    }

    #[\NoDiscard]
    public function findPosition(string $id): FindPositionFailure|Position
    {
        $rows = $this->fetchAll('Position not read', 'SELECT * FROM semesters_position WHERE id = ?', [$id]);

        return match (true) {
            null === $rows => FindPositionFailure::DatabaseFailed,
            [] === $rows => FindPositionFailure::NotFound,
            default => self::positionOf($rows[0]),
        };
    }

    #[\NoDiscard]
    public function positionsHeldBetween(string $memberRef, string $firstDay, string $lastDay): array|PositionsHeldBetweenFailure
    {
        $rows = $this->fetchAll(
            'Held positions not read',
            'SELECT DISTINCT p.* '.self::HELD_BETWEEN.'
            AND a.member_ref = ?
            ORDER BY p.sort_order, p.display_name, p.id',
            [$lastDay, $firstDay, $memberRef],
        );

        return null === $rows ? PositionsHeldBetweenFailure::DatabaseFailed : array_map(self::positionOf(...), $rows);
    }

    #[\NoDiscard]
    public function positionHoldersBetween(string $firstDay, string $lastDay): array|PositionHoldersBetweenFailure
    {
        $rows = $this->fetchAll(
            'Position holders not read',
            'SELECT DISTINCT a.member_ref, p.id, p.sort_order, p.display_name '.self::HELD_BETWEEN.'
            ORDER BY a.member_ref, p.sort_order, p.display_name, p.id',
            [$lastDay, $firstDay],
        );
        if (null === $rows) {
            return PositionHoldersBetweenFailure::DatabaseFailed;
        }
        $holders = [];
        foreach ($rows as $row) {
            $holders[self::string($row, 'member_ref')][] = self::string($row, 'id');
        }

        return $holders;
    }

    #[\NoDiscard]
    public function positionsOfMember(string $memberRef): array|PositionsOfMemberFailure
    {
        $rows = $this->fetchAll(
            'Positions of the member not read',
            'SELECT p.*, a.is_discharged, s.id AS semester_id, s.display_name AS semester_name, s.starts_on, s.next_starts_on
            '.self::ASSIGNMENT_TABLES.'
            WHERE a.member_ref = ?
            ORDER BY s.starts_on, p.sort_order, p.display_name, p.id',
            [$memberRef],
        );

        return null === $rows ? PositionsOfMemberFailure::DatabaseFailed : array_map(
            static fn (array $row): array => [
                new Semester(self::string($row, 'semester_id'), self::string($row, 'semester_name'), self::string($row, 'starts_on'), self::nullableString($row, 'next_starts_on')),
                self::positionOf($row),
                self::discharged($row),
            ],
            $rows,
        );
    }

    #[\NoDiscard]
    public function countSemesters(SemesterCriteria $criteria): CountSemestersFailure|int
    {
        [$where, $parameters] = self::semesterConditions($criteria);
        $rows = $this->fetchAll('Semesters not counted', 'SELECT COUNT(*) AS total FROM ('.self::SEMESTERS_WITH_NEXT.') s WHERE '.$where, $parameters);

        return null === $rows ? CountSemestersFailure::DatabaseFailed : self::total($rows);
    }

    #[\NoDiscard]
    public function searchSemesters(SemesterCriteria $criteria, bool $newestFirst, int $offset, int $limit): array|SearchSemestersFailure
    {
        [$where, $parameters] = self::semesterConditions($criteria);
        $rows = $this->fetchAll(
            'Semesters not searched',
            'SELECT * FROM ('.self::SEMESTERS_WITH_NEXT.') s WHERE '.$where
            .' ORDER BY s.starts_on '.($newestFirst ? 'DESC' : 'ASC').self::page($offset, $limit),
            $parameters,
        );

        return null === $rows ? SearchSemestersFailure::DatabaseFailed : array_map(self::semesterOf(...), $rows);
    }

    #[\NoDiscard]
    public function countAssignments(AssignmentCriteria $criteria): CountAssignmentsFailure|int
    {
        [$where, $parameters] = self::assignmentConditions($criteria);
        $rows = $this->fetchAll('Assignments not counted', 'SELECT COUNT(*) AS total '.self::ASSIGNMENT_TABLES.' WHERE '.$where, $parameters);

        return null === $rows ? CountAssignmentsFailure::DatabaseFailed : self::total($rows);
    }

    #[\NoDiscard]
    public function searchAssignments(AssignmentCriteria $criteria, AssignmentOrder $order, bool $descending, int $offset, int $limit): array|SearchAssignmentsFailure
    {
        [$where, $parameters] = self::assignmentConditions($criteria);
        $direction = $descending ? 'DESC' : 'ASC';
        $orderBy = match ($order) {
            AssignmentOrder::Position => "p.sort_order {$direction}, p.display_name {$direction}, s.starts_on DESC, a.member_ref",
            AssignmentOrder::Relevance, AssignmentOrder::Semester, AssignmentOrder::Member => "s.starts_on {$direction}, p.sort_order, p.display_name, a.member_ref",
        };
        $rows = $this->fetchAll(
            'Assignments not searched',
            'SELECT p.*, a.member_ref, a.is_discharged, s.id AS semester_id, s.display_name AS semester_name, s.starts_on, s.next_starts_on
            '.self::ASSIGNMENT_TABLES.' WHERE '.$where.' ORDER BY '.$orderBy.', p.id'.self::page($offset, $limit),
            $parameters,
        );

        return null === $rows ? SearchAssignmentsFailure::DatabaseFailed : array_map(
            static fn (array $row): array => [
                new Semester(self::string($row, 'semester_id'), self::string($row, 'semester_name'), self::string($row, 'starts_on'), self::nullableString($row, 'next_starts_on')),
                self::positionOf($row),
                new Assignment(self::string($row, 'id'), self::string($row, 'member_ref'), self::discharged($row)),
            ],
            $rows,
        );
    }

    #[\NoDiscard]
    public function savePosition(Position $position): ?SavePositionFailure
    {
        $saved = $this->execute(
            'Position not saved',
            'INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge, is_archived) VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), sort_order = VALUES(sort_order), abbreviation = VALUES(abbreviation), is_charge = VALUES(is_charge), is_archived = VALUES(is_archived)',
            [$position->id, $position->displayName, $position->sortOrder, $position->abbreviation, $position->isCharge ? 1 : 0, $position->isArchived ? 1 : 0],
        );

        return $saved ? null : SavePositionFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function nextPositionSortOrder(): int|NextPositionSortOrderFailure
    {
        $rows = $this->fetchAll('Position order not read', 'SELECT COALESCE(MAX(sort_order) + 1, 0) AS next FROM semesters_position');
        if (null === $rows) {
            return NextPositionSortOrderFailure::DatabaseFailed;
        }

        return (int) self::string($rows[0] ?? throw new Unrecoverable('an aggregate query without GROUP BY returns one row'), 'next');
    }

    #[\NoDiscard]
    public function reorderPositions(array $ids): ?ReorderPositionsFailure
    {
        $positions = $this->positions();
        if ($positions instanceof PositionsFailure) {
            return ReorderPositionsFailure::DatabaseFailed;
        }
        $others = array_values(array_diff(array_map(static fn (Position $position): string => $position->id, $positions), $ids));
        foreach ([...$ids, ...$others] as $order => $id) {
            if (!$this->execute('Positions not reordered', 'UPDATE semesters_position SET sort_order = ? WHERE id = ?', [$order, $id])) {
                return ReorderPositionsFailure::DatabaseFailed;
            }
        }

        return null;
    }

    #[\NoDiscard]
    public function deletePosition(string $id): ?DeletePositionFailure
    {
        return $this->execute('Position not deleted', 'DELETE FROM semesters_position WHERE id = ?', [$id]) ? null : DeletePositionFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function assignments(string $semesterId): array|AssignmentsFailure
    {
        $rows = $this->fetchAll(
            'Assignments not read',
            'SELECT a.position_id, a.member_ref, a.is_discharged FROM semesters_assignment a
            JOIN semesters_position p ON p.id = a.position_id
            WHERE a.semester_id = ? ORDER BY p.sort_order, p.display_name, a.member_ref',
            [$semesterId],
        );

        return null === $rows ? AssignmentsFailure::DatabaseFailed : array_map(
            static fn (array $row): Assignment => new Assignment(self::string($row, 'position_id'), self::string($row, 'member_ref'), self::discharged($row)),
            $rows,
        );
    }

    #[\NoDiscard]
    public function hasAssignments(?string $semesterId, ?string $positionId): bool|HasAssignmentsFailure
    {
        $rows = $this->fetchAll(
            'Assignments not read',
            'SELECT 1 FROM semesters_assignment WHERE semester_id = COALESCE(?, semester_id) AND position_id = COALESCE(?, position_id) LIMIT 1',
            [$semesterId, $positionId],
        );

        return null === $rows ? HasAssignmentsFailure::DatabaseFailed : [] !== $rows;
    }

    #[\NoDiscard]
    public function addAssignment(string $semesterId, Assignment $assignment): ?AddAssignmentFailure
    {
        $added = $this->execute(
            'Assignment not added',
            'INSERT IGNORE INTO semesters_assignment (semester_id, position_id, member_ref) VALUES (?, ?, ?)',
            [$semesterId, $assignment->positionId, $assignment->memberId],
        );

        return $added ? null : AddAssignmentFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function setDischarged(string $semesterId, Assignment $assignment): ?SetDischargedFailure
    {
        $updated = $this->execute(
            'Assignment not discharged',
            'UPDATE semesters_assignment SET is_discharged = ? WHERE semester_id = ? AND position_id = ? AND member_ref = ?',
            [null === $assignment->isDischarged ? null : (int) $assignment->isDischarged, $semesterId, $assignment->positionId, $assignment->memberId],
        );

        return $updated ? null : SetDischargedFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function removeAssignment(string $semesterId, Assignment $assignment): ?RemoveAssignmentFailure
    {
        $removed = $this->execute(
            'Assignment not removed',
            'DELETE FROM semesters_assignment WHERE semester_id = ? AND position_id = ? AND member_ref = ?',
            [$semesterId, $assignment->positionId, $assignment->memberId],
        );

        return $removed ? null : RemoveAssignmentFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function handoverDays(): HandoverDaysFailure|HandoverPeriod
    {
        $rows = $this->fetchAll('Handover period not read', 'SELECT handover_days FROM semesters_settings WHERE id = 1');
        if (null === $rows) {
            return HandoverDaysFailure::DatabaseFailed;
        }
        $handover = HandoverPeriod::parse([] === $rows ? HandoverPeriod::DEFAULT_DAYS : (int) self::string($rows[0], 'handover_days'));
        if ($handover instanceof ParseHandoverPeriodFailure) {
            throw new Unrecoverable('the stored handover period lies between 0 and 90 days: the table checks it');
        }

        return $handover;
    }

    #[\NoDiscard]
    public function saveHandoverDays(HandoverPeriod $handover): ?SaveHandoverDaysFailure
    {
        $saved = $this->execute(
            'Handover period not saved',
            'INSERT INTO semesters_settings (id, handover_days) VALUES (1, ?) ON DUPLICATE KEY UPDATE handover_days = VALUES(handover_days)',
            [$handover->days],
        );

        return $saved ? null : SaveHandoverDaysFailure::DatabaseFailed;
    }

    /**
     * The WHERE clause of a semester search over SEMESTERS_WITH_NEXT. A
     * semester ends the day before the next one starts; the newest has no
     * end, so it ends after every day and before none.
     *
     * @return array{string, list<string>}
     */
    private static function semesterConditions(SemesterCriteria $criteria): array
    {
        $conditions = ['1 = 1'];
        $parameters = [];
        foreach ($criteria->texts as $text) {
            $conditions[] = self::anyLike('s.display_name', self::semesterPatterns($text), $parameters);
        }
        foreach ($criteria->excluded as $text) {
            $conditions[] = 'NOT '.self::anyLike('s.display_name', self::semesterPatterns($text), $parameters);
        }
        foreach ($criteria->starts as $range) {
            $conditions[] = self::inRange('s.starts_on', $range, $parameters);
        }
        foreach ($criteria->ends as $range) {
            if (null !== $range->from) {
                $conditions[] = '(s.next_starts_on IS NULL OR DATE_SUB(s.next_starts_on, INTERVAL 1 DAY) >= ?)';
                $parameters[] = $range->from;
            }
            if (null !== $range->to) {
                $conditions[] = '(s.next_starts_on IS NOT NULL AND DATE_SUB(s.next_starts_on, INTERVAL 1 DAY) <= ?)';
                $parameters[] = $range->to;
            }
        }

        return [implode(' AND ', $conditions), $parameters];
    }

    /**
     * @return list<string>
     */
    private static function semesterPatterns(SemesterText $text): array
    {
        return [
            ...array_merge([], ...array_map(LikePatterns::wordStart(...), $text->wordStarts)),
            ...array_merge([], ...array_map(LikePatterns::contains(...), $text->contains)),
        ];
    }

    /**
     * The WHERE clause of an assignment search over ASSIGNMENT_TABLES.
     * Kürzel are compared with `=`, which ignores case in the column's
     * collation; an Amt has none, so COALESCE keeps NOT from seeing NULL.
     *
     * @return array{string, list<string>}
     */
    private static function assignmentConditions(AssignmentCriteria $criteria): array
    {
        $conditions = ['1 = 1'];
        $parameters = [];
        foreach ($criteria->texts as $text) {
            $conditions[] = self::assignmentText($text, LikePatterns::contains($text->text), $parameters);
        }
        foreach ($criteria->excluded as $text) {
            $conditions[] = 'NOT '.self::assignmentText($text, LikePatterns::wordStart($text->text), $parameters);
        }
        $byId = ['a.member_ref' => $criteria->memberRefs, 's.id' => $criteria->semesters, 'p.id' => $criteria->positions];
        foreach ($byId as $column => $filters) {
            foreach ($filters as $filter) {
                if ([] === $filter->values) {
                    $conditions[] = $filter->negated ? '1 = 1' : '1 = 0';

                    continue;
                }
                $conditions[] = $column.' '.($filter->negated ? 'NOT IN' : 'IN').' ('.self::placeholders($filter->values).')';
                array_push($parameters, ...$filter->values);
            }
        }
        if (null !== $criteria->isCharge) {
            $conditions[] = 'p.is_charge = '.($criteria->isCharge ? '1' : '0');
        }
        if ([] !== $criteria->discharged) {
            $states = array_map(static fn (?bool $state): string => match ($state) {
                true => 'a.is_discharged = 1',
                false => 'a.is_discharged = 0',
                null => 'a.is_discharged IS NULL',
            }, $criteria->discharged);
            $conditions[] = 'p.is_charge = 1 AND ('.implode(' OR ', $states).')';
        }
        foreach ($criteria->starts as $range) {
            $conditions[] = self::inRange('s.starts_on', $range, $parameters);
        }

        return [implode(' AND ', $conditions), $parameters];
    }

    /**
     * @param list<string> $patterns
     * @param list<string> $parameters
     */
    private static function assignmentText(AssignmentText $text, array $patterns, array &$parameters): string
    {
        $alternatives = [
            self::anyLike('p.display_name', $patterns, $parameters),
            self::anyLike('s.display_name', self::semesterPatterns($text->semester), $parameters),
            "COALESCE(p.abbreviation, '') = ?",
        ];
        $parameters[] = $text->text;
        if ([] !== $text->memberRefs) {
            $alternatives[] = 'a.member_ref IN ('.self::placeholders($text->memberRefs).')';
            array_push($parameters, ...$text->memberRefs);
        }

        return '('.implode(' OR ', $alternatives).')';
    }

    /**
     * @param list<string> $patterns
     * @param list<string> $parameters
     */
    private static function anyLike(string $column, array $patterns, array &$parameters): string
    {
        array_push($parameters, ...$patterns);

        return '('.implode(' OR ', array_fill(0, count($patterns), "{$column} LIKE ?")).')';
    }

    /**
     * @param list<string> $parameters
     */
    private static function inRange(string $column, DayRange $range, array &$parameters): string
    {
        $conditions = ['1 = 1'];
        if (null !== $range->from) {
            $conditions[] = "{$column} >= ?";
            $parameters[] = $range->from;
        }
        if (null !== $range->to) {
            $conditions[] = "{$column} <= ?";
            $parameters[] = $range->to;
        }

        return '('.implode(' AND ', $conditions).')';
    }

    /**
     * @param non-empty-list<string> $values
     */
    private static function placeholders(array $values): string
    {
        return implode(', ', array_fill(0, count($values), '?'));
    }

    private static function page(int $offset, int $limit): string
    {
        return ' LIMIT '.max(0, $limit).' OFFSET '.max(0, $offset);
    }

    /**
     * @param list<array<string, mixed>> $rows
     */
    private static function total(array $rows): int
    {
        return (int) self::string($rows[0] ?? throw new Unrecoverable('an aggregate query without GROUP BY returns one row'), 'total');
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function semesterOf(array $row): Semester
    {
        return new Semester(self::string($row, 'id'), self::string($row, 'display_name'), self::string($row, 'starts_on'), self::nullableString($row, 'next_starts_on'));
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function positionOf(array $row): Position
    {
        return new Position(
            self::string($row, 'id'),
            self::string($row, 'display_name'),
            (int) self::string($row, 'sort_order'),
            self::nullableString($row, 'abbreviation'),
            '1' === self::string($row, 'is_charge'),
            '1' === self::string($row, 'is_archived'),
        );
    }

    /**
     * A column the queries above select and the schema declares NOT NULL.
     *
     * @param array<string, mixed> $row
     */
    private static function string(array $row, string $column): string
    {
        $value = $row[$column] ?? null;
        if (!is_scalar($value)) {
            throw new Unrecoverable("the column {$column} of a selected row is a scalar value: the query selects it and the schema declares it NOT NULL");
        }

        return (string) $value;
    }

    /**
     * Whether the Convent discharged the selected assignment, or null while
     * it has not decided.
     *
     * @param array<string, mixed> $row
     */
    private static function discharged(array $row): ?bool
    {
        $value = self::nullableString($row, 'is_discharged');

        return null === $value ? null : '1' === $value;
    }

    /**
     * A column the queries above select that may be NULL.
     *
     * @param array<string, mixed> $row
     */
    private static function nullableString(array $row, string $column): ?string
    {
        return null === ($row[$column] ?? null) ? null : self::string($row, $column);
    }

    /**
     * @param string                $action     what failed, for the log, such as "Semester not saved"
     * @param list<null|int|string> $parameters
     *
     * @return bool false if the statement failed, which is logged
     */
    private function execute(string $action, string $sql, array $parameters): bool
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);
        if ($affected instanceof ExecuteStatementFailure) {
            $this->logger->error($action, ['failure' => $affected]);

            return false;
        }

        return true;
    }

    /**
     * @param string                $action     what failed, for the log, such as "Semester not read"
     * @param list<null|int|string> $parameters
     *
     * @return null|list<array<string, mixed>> null if the query failed, which is logged
     */
    private function fetchAll(string $action, string $sql, array $parameters = []): ?array
    {
        $rows = $this->persistence->fetchAll($sql, $parameters);
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error($action, ['failure' => $rows]);

            return null;
        }

        return $rows;
    }
}
