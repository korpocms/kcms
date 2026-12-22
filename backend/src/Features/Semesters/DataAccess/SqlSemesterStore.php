<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Semesters\Domain\Model\Assignment;
use Kcms\Features\Semesters\Domain\Model\HandoverPeriod;
use Kcms\Features\Semesters\Domain\Model\ParseHandoverPeriodFailure;
use Kcms\Features\Semesters\Domain\Model\Position;
use Kcms\Features\Semesters\Domain\Model\Semester;
use Kcms\Features\Semesters\Domain\Ports\AddAssignmentFailure;
use Kcms\Features\Semesters\Domain\Ports\AssignmentsFailure;
use Kcms\Features\Semesters\Domain\Ports\DeletePositionFailure;
use Kcms\Features\Semesters\Domain\Ports\DeleteSemesterFailure;
use Kcms\Features\Semesters\Domain\Ports\FindPositionFailure;
use Kcms\Features\Semesters\Domain\Ports\FindSemesterFailure;
use Kcms\Features\Semesters\Domain\Ports\HandoverDaysFailure;
use Kcms\Features\Semesters\Domain\Ports\HasAssignmentsFailure;
use Kcms\Features\Semesters\Domain\Ports\HasSemesterStartingOnFailure;
use Kcms\Features\Semesters\Domain\Ports\NextPositionSortOrderFailure;
use Kcms\Features\Semesters\Domain\Ports\PositionsFailure;
use Kcms\Features\Semesters\Domain\Ports\PositionsHeldBetweenFailure;
use Kcms\Features\Semesters\Domain\Ports\PositionsOfMemberFailure;
use Kcms\Features\Semesters\Domain\Ports\RemoveAssignmentFailure;
use Kcms\Features\Semesters\Domain\Ports\ReorderPositionsFailure;
use Kcms\Features\Semesters\Domain\Ports\SaveHandoverDaysFailure;
use Kcms\Features\Semesters\Domain\Ports\SavePositionFailure;
use Kcms\Features\Semesters\Domain\Ports\SaveSemesterFailure;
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
 * starts, which the unique index on starts_on finds with one seek.
 */
final readonly class SqlSemesterStore implements SemesterStore
{
    /** The columns of a semester with the start of the next one, for semesterOf(). */
    private const string SEMESTER_COLUMNS = 's.id, s.display_name, s.starts_on,
        (SELECT MIN(n.starts_on) FROM semesters_semester n WHERE n.starts_on > s.starts_on) AS next_starts_on';

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function semesters(): array|SemestersFailure
    {
        $rows = $this->fetchAll('Semesters not read', 'SELECT '.self::SEMESTER_COLUMNS.' FROM semesters_semester s ORDER BY s.starts_on DESC');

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
        // A semester shares a day with the range when it starts by the last
        // day and no other semester starts after it by the first day, which
        // would end it before the range.
        $rows = $this->fetchAll(
            'Held positions not read',
            'SELECT DISTINCT p.* FROM semesters_position p
            JOIN semesters_assignment a ON a.position_id = p.id
            JOIN semesters_semester s ON s.id = a.semester_id
            WHERE a.member_ref = ? AND s.starts_on <= ?
            AND NOT EXISTS (SELECT 1 FROM semesters_semester n WHERE n.starts_on > s.starts_on AND n.starts_on <= ?)
            ORDER BY p.sort_order, p.display_name, p.id',
            [$memberRef, $lastDay, $firstDay],
        );

        return null === $rows ? PositionsHeldBetweenFailure::DatabaseFailed : array_map(self::positionOf(...), $rows);
    }

    #[\NoDiscard]
    public function positionsOfMember(string $memberRef): array|PositionsOfMemberFailure
    {
        $rows = $this->fetchAll(
            'Positions of the member not read',
            'SELECT p.*, a.is_discharged, s.id AS semester_id, s.display_name AS semester_name, s.starts_on,
            (SELECT MIN(n.starts_on) FROM semesters_semester n WHERE n.starts_on > s.starts_on) AS next_starts_on
            FROM semesters_assignment a
            JOIN semesters_position p ON p.id = a.position_id
            JOIN semesters_semester s ON s.id = a.semester_id
            WHERE a.member_ref = ?
            ORDER BY s.starts_on, p.sort_order, p.display_name, p.id',
            [$memberRef],
        );

        return null === $rows ? PositionsOfMemberFailure::DatabaseFailed : array_map(
            static fn (array $row): array => [
                new Semester(self::string($row, 'semester_id'), self::string($row, 'semester_name'), self::string($row, 'starts_on'), self::nullableString($row, 'next_starts_on')),
                self::positionOf($row),
                '1' === self::string($row, 'is_discharged'),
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
            static fn (array $row): Assignment => new Assignment(self::string($row, 'position_id'), self::string($row, 'member_ref'), '1' === self::string($row, 'is_discharged')),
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
            [$assignment->isDischarged ? 1 : 0, $semesterId, $assignment->positionId, $assignment->memberId],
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
