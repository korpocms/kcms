<?php

declare(strict_types=1);

namespace Kcms\Features\Events\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Events\Domain\Model\Event;
use Kcms\Features\Events\Domain\Model\FeedToken;
use Kcms\Features\Events\Domain\Model\Frequency;
use Kcms\Features\Events\Domain\Model\Obligation;
use Kcms\Features\Events\Domain\Model\Recurrence;
use Kcms\Features\Events\Domain\Ports\DeleteEventFailure;
use Kcms\Features\Events\Domain\Ports\DeleteObligationFailure;
use Kcms\Features\Events\Domain\Ports\EventsFailure;
use Kcms\Features\Events\Domain\Ports\EventStore;
use Kcms\Features\Events\Domain\Ports\FindEventBySlugFailure;
use Kcms\Features\Events\Domain\Ports\FindEventFailure;
use Kcms\Features\Events\Domain\Ports\FindFeedAccountFailure;
use Kcms\Features\Events\Domain\Ports\FindFeedTokenFailure;
use Kcms\Features\Events\Domain\Ports\FindObligationFailure;
use Kcms\Features\Events\Domain\Ports\NextObligationSortOrderFailure;
use Kcms\Features\Events\Domain\Ports\ObligationInUseFailure;
use Kcms\Features\Events\Domain\Ports\ObligationsFailure;
use Kcms\Features\Events\Domain\Ports\ReorderObligationsFailure;
use Kcms\Features\Events\Domain\Ports\SaveEventFailure;
use Kcms\Features\Events\Domain\Ports\SaveFeedTokenFailure;
use Kcms\Features\Events\Domain\Ports\SaveObligationFailure;
use Kcms\Features\Events\Domain\Ports\SlugTakenFailure;
use Psr\Log\LoggerInterface;

/**
 * The tables of the Events feature, read and written with plain SQL.
 *
 * A failed statement or a stored value that does not parse is logged
 * here, with the details the failures leave out.
 */
final readonly class SqlEventStore implements EventStore
{
    private const string DATE_TIME = 'Y-m-d H:i:s';

    /** An event with its skipped and its cancelled dates, each separated by commas. */
    private const string EVENT = 'SELECT e.*, (SELECT GROUP_CONCAT(s.skipped_on ORDER BY s.skipped_on) FROM events_skip s WHERE s.event_id = e.id) AS skipped,
        (SELECT GROUP_CONCAT(c.cancelled_on ORDER BY c.cancelled_on) FROM events_cancelled_date c WHERE c.event_id = e.id) AS cancelled_dates FROM events_event e';

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function events(?\DateTimeImmutable $from, ?\DateTimeImmutable $to, array $searchWords): array|EventsFailure
    {
        $conditions = [];
        $parameters = [];
        if (null !== $from) {
            // An all-day event's last day is stored at its midnight, which
            // reaches into any range that starts on that day.
            $conditions[] = '(e.ends_at >= ? OR e.repeat_until >= ?)';
            $parameters[] = $from->format(self::DATE_TIME);
            $parameters[] = $from->format('Y-m-d');
        }
        if (null !== $to) {
            $conditions[] = 'e.starts_at < ?';
            $parameters[] = $to->format(self::DATE_TIME);
        }
        foreach ($searchWords as $word) {
            $conditions[] = "CONCAT_WS(' ', e.title, e.location_name, e.address, e.description, e.dress_code) LIKE ?";
            $parameters[] = '%'.addcslashes($word, '\%_').'%';
        }
        $rows = $this->fetchAll(
            'Events not read',
            self::EVENT.([] === $conditions ? '' : ' WHERE '.implode(' AND ', $conditions)).' ORDER BY e.starts_at, e.id',
            $parameters,
        );
        if (null === $rows) {
            return EventsFailure::DatabaseFailed;
        }
        $events = [];
        foreach ($rows as $row) {
            $event = $this->eventOf($row);
            if (null === $event) {
                return EventsFailure::DatabaseFailed;
            }
            $events[] = $event;
        }

        return $events;
    }

    #[\NoDiscard]
    public function findEvent(string $id): Event|FindEventFailure
    {
        $rows = $this->fetchAll('Event not read', self::EVENT.' WHERE e.id = ?', [$id]);
        if (null === $rows) {
            return FindEventFailure::DatabaseFailed;
        }
        if ([] === $rows) {
            return FindEventFailure::NotFound;
        }

        return $this->eventOf($rows[0]) ?? FindEventFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function findEventBySlug(string $slug): Event|FindEventBySlugFailure
    {
        $rows = $this->fetchAll('Event not read', self::EVENT.' WHERE e.slug = ?', [$slug]);
        if (null === $rows) {
            return FindEventBySlugFailure::DatabaseFailed;
        }
        if ([] === $rows) {
            return FindEventBySlugFailure::NotFound;
        }

        return $this->eventOf($rows[0]) ?? FindEventBySlugFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function slugTaken(string $slug): bool|SlugTakenFailure
    {
        $rows = $this->fetchAll('Slug not read', 'SELECT 1 FROM events_event WHERE slug = ? LIMIT 1', [$slug]);

        return null === $rows ? SlugTakenFailure::DatabaseFailed : [] !== $rows;
    }

    #[\NoDiscard]
    public function saveEvent(Event $event): ?SaveEventFailure
    {
        $saved = $this->execute(
            'Event not saved',
            'INSERT INTO events_event (id, title, description, location_name, address, dress_code, starts_at, ends_at, all_day, is_public, obligation_id, slug,
                cancelled_at, repeat_frequency, repeat_interval, repeat_until, sequence, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description), location_name = VALUES(location_name), address = VALUES(address),
                dress_code = VALUES(dress_code), starts_at = VALUES(starts_at), ends_at = VALUES(ends_at), all_day = VALUES(all_day), is_public = VALUES(is_public),
                obligation_id = VALUES(obligation_id), cancelled_at = VALUES(cancelled_at), repeat_frequency = VALUES(repeat_frequency),
                repeat_interval = VALUES(repeat_interval), repeat_until = VALUES(repeat_until), sequence = VALUES(sequence), updated_at = VALUES(updated_at)',
            [
                $event->id, $event->title, $event->description, $event->locationName, $event->address, $event->dressCode,
                $event->startsAt->format(self::DATE_TIME), $event->endsAt->format(self::DATE_TIME), $event->allDay ? 1 : 0, $event->isPublic ? 1 : 0,
                $event->obligationId, $event->slug, $event->cancelledAt?->format(self::DATE_TIME), $event->recurrence?->frequency->value,
                $event->recurrence?->interval, $event->recurrence?->until, $event->sequence,
                $event->createdAt->format(self::DATE_TIME), $event->updatedAt->format(self::DATE_TIME),
            ],
        );
        if (!$saved
            || !$this->execute('Skipped dates not saved', 'DELETE FROM events_skip WHERE event_id = ?', [$event->id])
            || !$this->execute('Cancelled dates not saved', 'DELETE FROM events_cancelled_date WHERE event_id = ?', [$event->id])) {
            return SaveEventFailure::DatabaseFailed;
        }
        foreach ($event->skippedDates as $date) {
            if (!$this->execute('Skipped date not saved', 'INSERT INTO events_skip (event_id, skipped_on) VALUES (?, ?)', [$event->id, $date])) {
                return SaveEventFailure::DatabaseFailed;
            }
        }
        foreach ($event->cancelledDates as $date) {
            if (!$this->execute('Cancelled date not saved', 'INSERT INTO events_cancelled_date (event_id, cancelled_on) VALUES (?, ?)', [$event->id, $date])) {
                return SaveEventFailure::DatabaseFailed;
            }
        }

        return null;
    }

    #[\NoDiscard]
    public function deleteEvent(string $id): ?DeleteEventFailure
    {
        return $this->execute('Event not deleted', 'DELETE FROM events_event WHERE id = ?', [$id]) ? null : DeleteEventFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function obligations(): array|ObligationsFailure
    {
        $rows = $this->fetchAll('Obligations not read', 'SELECT * FROM events_obligation ORDER BY sort_order, display_name, id');

        return null === $rows ? ObligationsFailure::DatabaseFailed : array_map(self::obligationOf(...), $rows);
    }

    #[\NoDiscard]
    public function findObligation(string $id): FindObligationFailure|Obligation
    {
        $rows = $this->fetchAll('Obligation not read', 'SELECT * FROM events_obligation WHERE id = ?', [$id]);

        return match (true) {
            null === $rows => FindObligationFailure::DatabaseFailed,
            [] === $rows => FindObligationFailure::NotFound,
            default => self::obligationOf($rows[0]),
        };
    }

    #[\NoDiscard]
    public function saveObligation(Obligation $obligation): ?SaveObligationFailure
    {
        $saved = $this->execute(
            'Obligation not saved',
            'INSERT INTO events_obligation (id, display_name, abbreviation, sort_order) VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), abbreviation = VALUES(abbreviation), sort_order = VALUES(sort_order)',
            [$obligation->id, $obligation->displayName, $obligation->abbreviation, $obligation->sortOrder],
        );

        return $saved ? null : SaveObligationFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function nextObligationSortOrder(): int|NextObligationSortOrderFailure
    {
        $rows = $this->fetchAll('Obligations not read', 'SELECT COALESCE(MAX(sort_order) + 1, 0) AS next FROM events_obligation');

        return null === $rows ? NextObligationSortOrderFailure::DatabaseFailed : (int) self::string($rows[0], 'next');
    }

    #[\NoDiscard]
    public function reorderObligations(array $ids): ?ReorderObligationsFailure
    {
        $obligations = $this->obligations();
        if ($obligations instanceof ObligationsFailure) {
            return ReorderObligationsFailure::DatabaseFailed;
        }
        $others = array_values(array_diff(array_map(static fn (Obligation $obligation): string => $obligation->id, $obligations), $ids));
        foreach ([...$ids, ...$others] as $position => $id) {
            if (!$this->execute('Obligation not reordered', 'UPDATE events_obligation SET sort_order = ? WHERE id = ?', [$position, $id])) {
                return ReorderObligationsFailure::DatabaseFailed;
            }
        }

        return null;
    }

    #[\NoDiscard]
    public function obligationInUse(string $id): bool|ObligationInUseFailure
    {
        $rows = $this->fetchAll('Events not read', 'SELECT 1 FROM events_event WHERE obligation_id = ? LIMIT 1', [$id]);

        return null === $rows ? ObligationInUseFailure::DatabaseFailed : [] !== $rows;
    }

    #[\NoDiscard]
    public function deleteObligation(string $id): ?DeleteObligationFailure
    {
        return $this->execute('Obligation not deleted', 'DELETE FROM events_obligation WHERE id = ?', [$id]) ? null : DeleteObligationFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function findFeedAccount(#[\SensitiveParameter] string $token): FindFeedAccountFailure|string
    {
        $rows = $this->fetchAll('Feed token not read', 'SELECT user_ref FROM events_feed_token WHERE token = ?', [$token]);

        return match (true) {
            null === $rows => FindFeedAccountFailure::DatabaseFailed,
            [] === $rows => FindFeedAccountFailure::NotFound,
            default => self::string($rows[0], 'user_ref'),
        };
    }

    #[\NoDiscard]
    public function findFeedToken(string $userRef): FeedToken|FindFeedTokenFailure
    {
        $rows = $this->fetchAll('Feed token not read', 'SELECT token, created_at FROM events_feed_token WHERE user_ref = ?', [$userRef]);
        if (null === $rows) {
            return FindFeedTokenFailure::DatabaseFailed;
        }
        if ([] === $rows) {
            return FindFeedTokenFailure::NotFound;
        }
        $createdAt = $this->dateTime($rows[0], 'created_at');

        return null === $createdAt ? FindFeedTokenFailure::DatabaseFailed : new FeedToken($userRef, self::string($rows[0], 'token'), $createdAt);
    }

    #[\NoDiscard]
    public function saveFeedToken(FeedToken $token): ?SaveFeedTokenFailure
    {
        $saved = $this->execute(
            'Feed token not saved',
            'INSERT INTO events_feed_token (user_ref, token, created_at) VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE token = VALUES(token), created_at = VALUES(created_at)',
            [$token->userRef, $token->token, $token->createdAt->format(self::DATE_TIME)],
        );

        return $saved ? null : SaveFeedTokenFailure::DatabaseFailed;
    }

    /**
     * The event of a row, or null if a stored value does not parse, which
     * is logged.
     *
     * @param array<string, mixed> $row
     */
    private function eventOf(array $row): ?Event
    {
        $startsAt = $this->dateTime($row, 'starts_at');
        $endsAt = $this->dateTime($row, 'ends_at');
        $createdAt = $this->dateTime($row, 'created_at');
        $updatedAt = $this->dateTime($row, 'updated_at');
        $cancelledAt = null === ($row['cancelled_at'] ?? null) ? null : $this->dateTime($row, 'cancelled_at');
        $frequency = null === ($row['repeat_frequency'] ?? null) ? null : Frequency::tryFrom(self::string($row, 'repeat_frequency'));
        if (null === $startsAt || null === $endsAt || null === $createdAt || null === $updatedAt
            || (null === $cancelledAt && null !== ($row['cancelled_at'] ?? null))
            || (null === $frequency && null !== ($row['repeat_frequency'] ?? null))) {
            $this->logger->error('Event record corrupt', ['event' => $row['id'] ?? null]);

            return null;
        }
        $skipped = $row['skipped'] ?? null;
        $cancelledDates = $row['cancelled_dates'] ?? null;

        return new Event(
            self::string($row, 'id'),
            self::string($row, 'title'),
            self::string($row, 'description'),
            self::string($row, 'location_name'),
            self::string($row, 'address'),
            self::string($row, 'dress_code'),
            $startsAt,
            $endsAt,
            '1' === self::string($row, 'all_day'),
            '1' === self::string($row, 'is_public'),
            self::string($row, 'obligation_id'),
            self::string($row, 'slug'),
            $cancelledAt,
            null === $frequency ? null : new Recurrence($frequency, (int) self::string($row, 'repeat_interval'), self::string($row, 'repeat_until')),
            is_string($skipped) ? explode(',', $skipped) : [],
            is_string($cancelledDates) ? explode(',', $cancelledDates) : [],
            (int) self::string($row, 'sequence'),
            $createdAt,
            $updatedAt,
        );
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function obligationOf(array $row): Obligation
    {
        return new Obligation(self::string($row, 'id'), self::string($row, 'display_name'), self::string($row, 'abbreviation'), (int) self::string($row, 'sort_order'));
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
     * @param string                $action     what failed, for the log, such as "Event not saved"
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
     * @param string                $action     what failed, for the log, such as "Event not read"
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
