<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Chargieren\Domain\Model\ChargierenDate;
use Kcms\Features\Chargieren\Domain\Model\DateSpan;
use Kcms\Features\Chargieren\Domain\Model\ListedDate;
use Kcms\Features\Chargieren\Domain\Model\Visit;
use Kcms\Features\Chargieren\Domain\Ports\AddDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\AddParticipantsFailure;
use Kcms\Features\Chargieren\Domain\Ports\ChangeDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\DateStore;
use Kcms\Features\Chargieren\Domain\Ports\DeleteDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\FindDateBySlugFailure;
use Kcms\Features\Chargieren\Domain\Ports\FindDateFailure;
use Kcms\Features\Chargieren\Domain\Ports\ForgetParticipantFailure;
use Kcms\Features\Chargieren\Domain\Ports\IsHostFailure;
use Kcms\Features\Chargieren\Domain\Ports\ListDatesFailure;
use Kcms\Features\Chargieren\Domain\Ports\OwnDatesFailure;
use Kcms\Features\Chargieren\Domain\Ports\ParticipantsFailure;
use Kcms\Features\Chargieren\Domain\Ports\RemoveParticipantFailure;
use Kcms\Features\Chargieren\Domain\Ports\SlugTakenFailure;
use Kcms\Features\Chargieren\Domain\Ports\SpanFailure;
use Kcms\Features\Chargieren\Domain\Ports\VisitsFailure;
use Psr\Log\LoggerInterface;

/**
 * The tables of the Chargieren feature, read and written with plain SQL.
 *
 * A failed statement or a stored value that does not parse is logged
 * here, with the details the failures leave out.
 */
final readonly class SqlDateStore implements DateStore
{
    private const string DATE_TIME = 'Y-m-d H:i:s';

    /** MySQL and MariaDB: a foreign key names a row that does not exist. */
    private const int NO_REFERENCED_ROW = 1452;

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function findDate(string $id): ChargierenDate|FindDateFailure
    {
        $rows = $this->fetchAll('Chargiertermin not read', 'SELECT * FROM chargieren_date WHERE id = ?', [$id]);
        if (null === $rows) {
            return FindDateFailure::DatabaseFailed;
        }

        return [] === $rows ? FindDateFailure::NotFound : $this->dateOf($rows[0]) ?? FindDateFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function findDateBySlug(string $slug): ChargierenDate|FindDateBySlugFailure
    {
        $rows = $this->fetchAll('Chargiertermin not read', 'SELECT * FROM chargieren_date WHERE slug = ?', [$slug]);
        if (null === $rows) {
            return FindDateBySlugFailure::DatabaseFailed;
        }

        return [] === $rows ? FindDateBySlugFailure::NotFound : $this->dateOf($rows[0]) ?? FindDateBySlugFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function participants(string $id): array|ParticipantsFailure
    {
        $rows = $this->fetchAll('Participants not read', 'SELECT member_id FROM chargieren_participant WHERE date_id = ? ORDER BY member_id', [$id]);

        return null === $rows ? ParticipantsFailure::DatabaseFailed : array_map(static fn (array $row): string => self::string($row, 'member_id'), $rows);
    }

    #[\NoDiscard]
    public function listDates(\DateTimeImmutable $from, \DateTimeImmutable $to, \DateTimeImmutable $firstDay, \DateTimeImmutable $endDay, ?string $memberId): array|ListDatesFailure
    {
        $rows = $this->fetchAll(
            'Chargiertermine not read',
            'SELECT d.*,
                (SELECT COUNT(*) FROM chargieren_participant p WHERE p.date_id = d.id) AS participant_count,
                EXISTS (SELECT 1 FROM chargieren_participant o WHERE o.date_id = d.id AND o.member_id = ?) AS is_participant
            FROM chargieren_date d
            WHERE (d.all_day = 0 AND d.starts_at >= ? AND d.starts_at < ?) OR (d.all_day = 1 AND d.starts_at >= ? AND d.starts_at < ?)',
            // No member has an empty ID.
            [$memberId ?? '', ...array_map(static fn (\DateTimeImmutable $time): string => $time->format(self::DATE_TIME), [$from, $to, $firstDay, $endDay])],
        );
        if (null === $rows) {
            return ListDatesFailure::DatabaseFailed;
        }
        $dates = [];
        foreach ($rows as $row) {
            $date = $this->dateOf($row);
            if (null === $date) {
                return ListDatesFailure::DatabaseFailed;
            }
            $dates[] = new ListedDate($date, (int) self::string($row, 'participant_count'), '1' === self::string($row, 'is_participant'));
        }

        return $dates;
    }

    #[\NoDiscard]
    public function span(): DateSpan|SpanFailure
    {
        $rows = $this->fetchAll('Span of the Chargiertermine not read', 'SELECT all_day, MIN(starts_at) AS first_start, MAX(starts_at) AS last_start FROM chargieren_date GROUP BY all_day');
        if (null === $rows) {
            return SpanFailure::DatabaseFailed;
        }
        $spans = [];
        foreach ($rows as $row) {
            $first = $this->dateTime($row, 'first_start');
            $last = $this->dateTime($row, 'last_start');
            if (null === $first || null === $last) {
                $this->logger->error('Span of the Chargiertermine corrupt');

                return SpanFailure::DatabaseFailed;
            }
            $spans[(int) self::string($row, 'all_day')] = [$first, $last];
        }
        [$firstTimed, $lastTimed] = $spans[0] ?? [null, null];
        [$firstAllDay, $lastAllDay] = $spans[1] ?? [null, null];

        return new DateSpan($firstTimed, $lastTimed, $firstAllDay, $lastAllDay);
    }

    #[\NoDiscard]
    public function slugTaken(string $slug): bool|SlugTakenFailure
    {
        $rows = $this->fetchAll('Slug not read', 'SELECT 1 FROM chargieren_date WHERE slug = ? LIMIT 1', [$slug]);

        return null === $rows ? SlugTakenFailure::DatabaseFailed : [] !== $rows;
    }

    #[\NoDiscard]
    public function addDate(ChargierenDate $date): ?AddDateFailure
    {
        $added = $this->execute(
            'Chargiertermin not added',
            'INSERT INTO chargieren_date (id, slug, name, starts_at, all_day, location, dress_code, host_id, cancelled_at, sequence, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $date->id, $date->slug, $date->name, $date->startsAt->format(self::DATE_TIME), $date->isAllDay ? 1 : 0, $date->location, $date->dressCode,
                $date->hostId, $date->cancelledAt?->format(self::DATE_TIME), $date->sequence,
                $date->createdAt->format(self::DATE_TIME), $date->updatedAt->format(self::DATE_TIME),
            ],
        );

        return $added ? null : AddDateFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function changeDate(ChargierenDate $date): ?ChangeDateFailure
    {
        $changed = $this->execute(
            'Chargiertermin not changed',
            'UPDATE chargieren_date SET name = ?, starts_at = ?, all_day = ?, location = ?, dress_code = ?, host_id = ?, cancelled_at = ?, sequence = ?, updated_at = ?
            WHERE id = ?',
            [
                $date->name, $date->startsAt->format(self::DATE_TIME), $date->isAllDay ? 1 : 0, $date->location, $date->dressCode,
                $date->hostId, $date->cancelledAt?->format(self::DATE_TIME), $date->sequence, $date->updatedAt->format(self::DATE_TIME),
                $date->id,
            ],
        );

        return $changed ? null : ChangeDateFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function deleteDate(string $id): ?DeleteDateFailure
    {
        return $this->execute('Chargiertermin not deleted', 'DELETE FROM chargieren_date WHERE id = ?', [$id]) ? null : DeleteDateFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function visits(string $hostId): array|VisitsFailure
    {
        $rows = $this->fetchAll(
            'Visits not read',
            'SELECT d.*, (SELECT COUNT(*) FROM chargieren_participant p WHERE p.date_id = d.id) AS participant_count
            FROM chargieren_date d WHERE d.host_id = ? ORDER BY d.starts_at DESC, d.name, d.id',
            [$hostId],
        );
        if (null === $rows) {
            return VisitsFailure::DatabaseFailed;
        }
        $visits = [];
        foreach ($rows as $row) {
            $date = $this->dateOf($row);
            if (null === $date) {
                return VisitsFailure::DatabaseFailed;
            }
            $visits[] = new Visit($date, (int) self::string($row, 'participant_count'));
        }

        return $visits;
    }

    #[\NoDiscard]
    public function ownDates(string $memberId, \DateTimeImmutable $timedFrom, \DateTimeImmutable $allDayFrom): array|OwnDatesFailure
    {
        $rows = $this->fetchAll(
            'Own Chargiertermine not read',
            'SELECT d.* FROM chargieren_participant p JOIN chargieren_date d ON d.id = p.date_id
            WHERE p.member_id = ? AND d.starts_at >= IF(d.all_day = 1, ?, ?) ORDER BY d.starts_at, d.id',
            [$memberId, $allDayFrom->format(self::DATE_TIME), $timedFrom->format(self::DATE_TIME)],
        );
        if (null === $rows) {
            return OwnDatesFailure::DatabaseFailed;
        }
        $dates = [];
        foreach ($rows as $row) {
            $date = $this->dateOf($row);
            if (null === $date) {
                return OwnDatesFailure::DatabaseFailed;
            }
            $dates[] = $date;
        }

        return $dates;
    }

    #[\NoDiscard]
    public function isHost(string $organizationId): bool|IsHostFailure
    {
        $rows = $this->fetchAll('Host not checked', 'SELECT 1 FROM chargieren_date WHERE host_id = ? LIMIT 1', [$organizationId]);

        return null === $rows ? IsHostFailure::DatabaseFailed : [] !== $rows;
    }

    #[\NoDiscard]
    public function addParticipants(string $id, array $memberIds): ?AddParticipantsFailure
    {
        // One statement, so all rows are written or none; not INSERT
        // IGNORE, which would hide that the date was deleted meanwhile. In
        // one order, so additions at the same time do not deadlock.
        sort($memberIds);
        $added = $this->persistence->executeStatement(
            'INSERT INTO chargieren_participant (date_id, member_id) VALUES '.implode(', ', array_fill(0, count($memberIds), '(?, ?)'))
            .' ON DUPLICATE KEY UPDATE member_id = VALUES(member_id)',
            array_merge(...array_map(static fn (string $memberId): array => [$id, $memberId], $memberIds)),
        );
        if ($added instanceof ExecuteStatementFailure) {
            if (self::NO_REFERENCED_ROW === $added->errorCode) {
                return AddParticipantsFailure::UnknownDate;
            }
            $this->logger->error('Participants not added', ['failure' => $added]);

            return AddParticipantsFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function removeParticipant(string $id, string $memberId): ?RemoveParticipantFailure
    {
        return $this->execute('Participant not removed', 'DELETE FROM chargieren_participant WHERE date_id = ? AND member_id = ?', [$id, $memberId]) ? null : RemoveParticipantFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function forgetParticipant(string $memberId): ?ForgetParticipantFailure
    {
        return $this->execute('Member not removed from the Chargiertermine', 'DELETE FROM chargieren_participant WHERE member_id = ?', [$memberId]) ? null : ForgetParticipantFailure::DatabaseFailed;
    }

    /**
     * The date of a row, or null if a stored value does not parse, which
     * is logged.
     *
     * @param array<string, mixed> $row
     */
    private function dateOf(array $row): ?ChargierenDate
    {
        $startsAt = $this->dateTime($row, 'starts_at');
        $createdAt = $this->dateTime($row, 'created_at');
        $updatedAt = $this->dateTime($row, 'updated_at');
        $isCancelled = null !== ($row['cancelled_at'] ?? null);
        $cancelledAt = $isCancelled ? $this->dateTime($row, 'cancelled_at') : null;
        if (null === $startsAt || null === $createdAt || null === $updatedAt || ($isCancelled && null === $cancelledAt)) {
            $this->logger->error('Chargiertermin record corrupt', ['date' => $row['id'] ?? null]);

            return null;
        }

        return new ChargierenDate(
            self::string($row, 'id'),
            self::string($row, 'slug'),
            self::string($row, 'name'),
            $startsAt,
            '1' === self::string($row, 'all_day'),
            self::string($row, 'location'),
            self::string($row, 'dress_code'),
            null === ($row['host_id'] ?? null) ? null : self::string($row, 'host_id'),
            $cancelledAt,
            (int) self::string($row, 'sequence'),
            $createdAt,
            $updatedAt,
        );
    }

    /**
     * A DATETIME column as UTC time, or null if it does not parse, which
     * the caller logs.
     *
     * @param array<string, mixed> $row
     */
    private function dateTime(array $row, string $column): ?\DateTimeImmutable
    {
        $value = \DateTimeImmutable::createFromFormat('!'.self::DATE_TIME, self::string($row, $column), new \DateTimeZone('UTC'));

        return false === $value ? null : $value;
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
     * @param string                $action     what failed, for the log, such as "Chargiertermin not saved"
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
     * @param string                $action     what failed, for the log, such as "Chargiertermin not read"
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
