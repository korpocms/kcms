<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Semesters\Domain\Model\Assignment;
use Kcms\Features\Semesters\Domain\Model\Position;
use Kcms\Features\Semesters\Domain\Model\Semester;
use Kcms\Features\Semesters\Domain\Ports\SemesterStore;

/**
 * The tables of the Semesters feature, read and written with plain SQL.
 */
final readonly class SqlSemesterStore implements SemesterStore
{
    public function __construct(private Persistence $persistence) {}

    public function semesters(): array
    {
        return array_map(self::semesterOf(...), $this->fetchAll('SELECT * FROM semesters_semester ORDER BY starts_on DESC, id'));
    }

    public function semester(string $id): ?Semester
    {
        $rows = $this->fetchAll('SELECT * FROM semesters_semester WHERE id = ?', [$id]);

        return [] === $rows ? null : self::semesterOf($rows[0]);
    }

    public function overlaps(string $startsOn, string $endsOn, ?string $excludedId): bool
    {
        return [] !== $this->fetchAll(
            'SELECT 1 FROM semesters_semester WHERE starts_on <= ? AND ends_on >= ? AND id <> ? LIMIT 1',
            [$endsOn, $startsOn, $excludedId ?? ''],
        );
    }

    public function saveSemester(Semester $semester): void
    {
        $this->executeStatement(
            'INSERT INTO semesters_semester (id, display_name, starts_on, ends_on) VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), starts_on = VALUES(starts_on), ends_on = VALUES(ends_on)',
            [$semester->id, $semester->displayName, $semester->startsOn, $semester->endsOn],
        );
    }

    public function deleteSemester(string $id): void
    {
        $this->executeStatement('DELETE FROM semesters_semester WHERE id = ?', [$id]);
    }

    public function positions(): array
    {
        return array_map(self::positionOf(...), $this->fetchAll('SELECT * FROM semesters_position ORDER BY sort_order, display_name, id'));
    }

    public function position(string $id): ?Position
    {
        $rows = $this->fetchAll('SELECT * FROM semesters_position WHERE id = ?', [$id]);

        return [] === $rows ? null : self::positionOf($rows[0]);
    }

    public function positionsHeldOn(string $memberRef, string $day): array
    {
        return array_map(self::positionOf(...), $this->fetchAll(
            'SELECT p.* FROM semesters_position p
            JOIN semesters_assignment a ON a.position_id = p.id
            JOIN semesters_semester s ON s.id = a.semester_id
            WHERE a.member_ref = ? AND s.starts_on <= ? AND s.ends_on >= ?
            ORDER BY p.sort_order, p.display_name, p.id',
            [$memberRef, $day, $day],
        ));
    }

    public function savePosition(Position $position): void
    {
        $this->executeStatement(
            'INSERT INTO semesters_position (id, display_name, sort_order) VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), sort_order = VALUES(sort_order)',
            [$position->id, $position->displayName, $position->sortOrder],
        );
    }

    public function nextPositionSortOrder(): int
    {
        $rows = $this->fetchAll('SELECT COALESCE(MAX(sort_order) + 1, 0) AS next FROM semesters_position');

        return (int) self::string($rows[0], 'next');
    }

    public function reorderPositions(array $ids): void
    {
        $others = array_values(array_diff(array_map(static fn (Position $position): string => $position->id, $this->positions()), $ids));
        foreach ([...$ids, ...$others] as $position => $id) {
            $this->executeStatement('UPDATE semesters_position SET sort_order = ? WHERE id = ?', [$position, $id]);
        }
    }

    public function deletePosition(string $id): void
    {
        $this->executeStatement('DELETE FROM semesters_position WHERE id = ?', [$id]);
    }

    public function assignments(string $semesterId): array
    {
        return array_map(
            static fn (array $row): Assignment => new Assignment(self::string($row, 'position_id'), self::string($row, 'member_ref')),
            $this->fetchAll(
                'SELECT a.position_id, a.member_ref FROM semesters_assignment a
                JOIN semesters_position p ON p.id = a.position_id
                WHERE a.semester_id = ? ORDER BY p.sort_order, p.display_name, a.member_ref',
                [$semesterId],
            ),
        );
    }

    public function hasAssignments(?string $semesterId, ?string $positionId): bool
    {
        return [] !== $this->fetchAll(
            'SELECT 1 FROM semesters_assignment WHERE semester_id = COALESCE(?, semester_id) AND position_id = COALESCE(?, position_id) LIMIT 1',
            [$semesterId, $positionId],
        );
    }

    public function addAssignment(string $semesterId, Assignment $assignment): void
    {
        $this->executeStatement(
            'INSERT IGNORE INTO semesters_assignment (semester_id, position_id, member_ref) VALUES (?, ?, ?)',
            [$semesterId, $assignment->positionId, $assignment->memberId],
        );
    }

    public function removeAssignment(string $semesterId, Assignment $assignment): void
    {
        $this->executeStatement(
            'DELETE FROM semesters_assignment WHERE semester_id = ? AND position_id = ? AND member_ref = ?',
            [$semesterId, $assignment->positionId, $assignment->memberId],
        );
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function semesterOf(array $row): Semester
    {
        return new Semester(self::string($row, 'id'), self::string($row, 'display_name'), self::string($row, 'starts_on'), self::string($row, 'ends_on'));
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function positionOf(array $row): Position
    {
        return new Position(self::string($row, 'id'), self::string($row, 'display_name'), (int) self::string($row, 'sort_order'));
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function string(array $row, string $column): string
    {
        $value = $row[$column] ?? null;
        if (!is_scalar($value)) {
            throw new \UnexpectedValueException("The column {$column} is not a scalar value.");
        }

        return (string) $value;
    }

    /**
     * @param list<null|int|string> $parameters
     */
    private function executeStatement(string $sql, array $parameters = []): int
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);
        if ($affected instanceof ExecuteStatementFailure) {
            // Transitional (ADR 037): Features/Semesters is migrated in a later slice.
            throw new \RuntimeException(sprintf('Database statement failed: SQLSTATE %s, error %d.', $affected->sqlState ?? 'unknown', $affected->errorCode));
        }

        return $affected;
    }

    /**
     * @param list<null|int|string> $parameters
     *
     * @return list<array<string, mixed>>
     */
    private function fetchAll(string $sql, array $parameters = []): array
    {
        $rows = $this->persistence->fetchAll($sql, $parameters);
        if ($rows instanceof FetchAllFailure) {
            // Transitional (ADR 037): Features/Semesters is migrated in a later slice.
            throw new \RuntimeException(sprintf('Database query failed: SQLSTATE %s, error %d.', $rows->sqlState ?? 'unknown', $rows->errorCode));
        }

        return $rows;
    }
}
