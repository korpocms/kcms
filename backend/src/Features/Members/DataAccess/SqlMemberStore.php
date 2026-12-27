<?php

declare(strict_types=1);

namespace Kcms\Features\Members\DataAccess;

use Doctrine\DBAL\Exception as DbalException;
use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Core\TextMatching\PublicApi\LikePatterns;
use Kcms\Features\Members\Domain\Model\Address;
use Kcms\Features\Members\Domain\Model\Contact;
use Kcms\Features\Members\Domain\Model\Member;
use Kcms\Features\Members\Domain\Model\MemberOrder;
use Kcms\Features\Members\Domain\Model\MemberStatus;
use Kcms\Features\Members\Domain\Model\ProfileData;
use Kcms\Features\Members\Domain\Model\StatusChange;
use Kcms\Features\Members\Domain\Ports\AddStatusChangeFailure;
use Kcms\Features\Members\Domain\Ports\BirthDatesFailure;
use Kcms\Features\Members\Domain\Ports\ConfirmAddressFailure;
use Kcms\Features\Members\Domain\Ports\ConfirmEmailFailure;
use Kcms\Features\Members\Domain\Ports\ContactsOnFailure;
use Kcms\Features\Members\Domain\Ports\CountMembersFailure;
use Kcms\Features\Members\Domain\Ports\CreateMemberFailure;
use Kcms\Features\Members\Domain\Ports\CurrentMembersOnFailure;
use Kcms\Features\Members\Domain\Ports\DeleteMemberFailure;
use Kcms\Features\Members\Domain\Ports\DeleteStatusFailure;
use Kcms\Features\Members\Domain\Ports\FindMemberFailure;
use Kcms\Features\Members\Domain\Ports\FindStatusFailure;
use Kcms\Features\Members\Domain\Ports\HasStatusChangeOnFailure;
use Kcms\Features\Members\Domain\Ports\IsStatusUsedFailure;
use Kcms\Features\Members\Domain\Ports\LinkUserFailure;
use Kcms\Features\Members\Domain\Ports\MemberFilter;
use Kcms\Features\Members\Domain\Ports\MemberNamesFailure;
use Kcms\Features\Members\Domain\Ports\MemberOfUserWithStatusOnFailure;
use Kcms\Features\Members\Domain\Ports\MembersByNameFailure;
use Kcms\Features\Members\Domain\Ports\MemberStore;
use Kcms\Features\Members\Domain\Ports\MembersWithStatusOnFailure;
use Kcms\Features\Members\Domain\Ports\NextStatusSortOrderFailure;
use Kcms\Features\Members\Domain\Ports\ProfileDataFailure;
use Kcms\Features\Members\Domain\Ports\RemoveStatusChangeFailure;
use Kcms\Features\Members\Domain\Ports\ReorderStatusesFailure;
use Kcms\Features\Members\Domain\Ports\SaveDatesFailure;
use Kcms\Features\Members\Domain\Ports\SaveMemberFailure;
use Kcms\Features\Members\Domain\Ports\SavePhotoTypeFailure;
use Kcms\Features\Members\Domain\Ports\SaveProfileDataFailure;
use Kcms\Features\Members\Domain\Ports\SaveStatusFailure;
use Kcms\Features\Members\Domain\Ports\SearchMembersFailure;
use Kcms\Features\Members\Domain\Ports\StatusChangesBetweenFailure;
use Kcms\Features\Members\Domain\Ports\StatusChangesFailure;
use Kcms\Features\Members\Domain\Ports\StatusesFailure;
use Kcms\Features\Members\Domain\Ports\UpdateStatusChangeFailure;
use Psr\Log\LoggerInterface;

/**
 * The tables of the Members feature, read and written with plain SQL.
 *
 * A failed statement is logged here, with the details the failures leave
 * out.
 */
final readonly class SqlMemberStore implements MemberStore
{
    // The unique index (member_id, since) answers the subquery per member
    // with one seek, without window functions.
    private const string WITH_STATUS = 'SELECT '.self::COLUMNS.', (
            SELECT h.status_id FROM members_member_status h
            WHERE h.member_id = m.id AND h.since <= ?
            ORDER BY h.since DESC LIMIT 1
        ) AS status_id
        FROM members_member m';

    private const string COLUMNS = 'm.id, m.first_name, m.last_name, m.user_ref, m.left_at, m.died_at, m.nickname, m.photo_type, (
            SELECT MIN(j.since) FROM members_member_status j WHERE j.member_id = m.id
        ) AS joined_on';

    /** The columns the guess pass of search needs. */
    private const string NAME_COLUMNS = 'm.id, m.first_name, m.last_name, m.left_at, m.died_at, m.nickname';

    /** The texts search words are matched against: the full name and the nickname. */
    private const array SEARCHED_TEXTS = ["CONCAT(m.first_name, ' ', m.last_name)", "COALESCE(m.nickname, '')"];

    /** The address slots of a member, each a fixed group of columns. */
    private const int ADDRESS_SLOTS = 4;

    /** The columns of one address slot, after the prefix address<slot>_. */
    private const array ADDRESS_PARTS = ['label', 'supplement', 'street', 'house_number', 'postcode', 'city', 'region', 'country', 'latitude', 'longitude', 'confirmed_at'];

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function membersWithStatusOn(string $day): array|MembersWithStatusOnFailure
    {
        $rows = $this->fetchAll('Members not read', self::WITH_STATUS.' ORDER BY m.last_name, m.first_name, m.id', [$day]);

        return null === $rows ? MembersWithStatusOnFailure::DatabaseFailed : array_map(self::withStatusOf(...), $rows);
    }

    #[\NoDiscard]
    public function membersByName(): array|MembersByNameFailure
    {
        $rows = $this->fetchAll('Member names not read', 'SELECT m.id, m.first_name, m.last_name, m.user_ref, m.left_at, m.died_at FROM members_member m ORDER BY m.last_name, m.first_name, m.id');

        return null === $rows ? MembersByNameFailure::DatabaseFailed : array_map(self::memberOf(...), $rows);
    }

    #[\NoDiscard]
    public function currentMembersOn(string $day): array|CurrentMembersOnFailure
    {
        $rows = $this->fetchAll(
            'Current members not read',
            'SELECT '.self::COLUMNS.', NULLIF(m.email, \'\') AS email, (
                SELECT h.status_id FROM members_member_status h
                WHERE h.member_id = m.id AND h.since <= ?
                ORDER BY h.since DESC LIMIT 1
            ) AS status_id
            FROM members_member m
            WHERE (m.left_at IS NULL OR m.left_at > ?) AND (m.died_at IS NULL OR m.died_at > ?)
            ORDER BY m.last_name, m.first_name, m.id',
            [$day, $day, $day],
        );

        return null === $rows ? CurrentMembersOnFailure::DatabaseFailed : array_map(
            static fn (array $row): array => [...self::withStatusOf($row), self::optional($row, 'email')],
            $rows,
        );
    }

    #[\NoDiscard]
    public function contactsOn(string $day): array|ContactsOnFailure
    {
        $rows = $this->fetchAll(
            'Contacts not read',
            'SELECT m.id, m.first_name, m.last_name, m.email, m.mobile, m.phone, m.nickname, s.display_name AS status_name, m.photo_type, '.self::addressColumns().'
            FROM members_member m
            LEFT JOIN members_status s ON s.id = (
                SELECT h.status_id FROM members_member_status h
                WHERE h.member_id = m.id AND h.since <= ?
                ORDER BY h.since DESC LIMIT 1
            )
            WHERE (m.left_at IS NULL OR m.left_at > ?) AND (m.died_at IS NULL OR m.died_at > ?)
            ORDER BY m.last_name, m.first_name, m.id',
            [$day, $day, $day],
        );

        return null === $rows ? ContactsOnFailure::DatabaseFailed : array_map(
            static fn (array $row): Contact => new Contact(
                self::string($row, 'id'),
                self::string($row, 'first_name'),
                self::string($row, 'last_name'),
                self::filled($row, 'email'),
                self::filled($row, 'mobile'),
                self::filled($row, 'phone'),
                self::filled($row, 'nickname'),
                self::filled($row, 'status_name'),
                self::addressesOf($row),
                null !== self::optional($row, 'photo_type'),
            ),
            $rows,
        );
    }

    #[\NoDiscard]
    public function memberOfUserWithStatusOn(string $userRef, string $day): array|MemberOfUserWithStatusOnFailure
    {
        $rows = $this->fetchAll('Member of an account not read', self::WITH_STATUS.' WHERE m.user_ref = ?', [$day, $userRef]);

        return match (true) {
            null === $rows => MemberOfUserWithStatusOnFailure::DatabaseFailed,
            [] === $rows => MemberOfUserWithStatusOnFailure::NotFound,
            default => self::withStatusOf($rows[0]),
        };
    }

    #[\NoDiscard]
    public function searchMembers(MemberFilter $filter, MemberOrder $order, int $offset, int $limit): array|SearchMembersFailure
    {
        [$sql, $parameters] = self::searchSql($filter, self::COLUMNS, MemberOrder::Relevance === $order);
        $orderBy = match ($order) {
            MemberOrder::Relevance => 't.word_rank, t.last_name, t.first_name, t.id',
            MemberOrder::Name => 't.last_name, t.first_name, t.id',
            MemberOrder::NameDescending => 't.last_name DESC, t.first_name DESC, t.id DESC',
            MemberOrder::Status => 's.sort_order IS NULL, s.sort_order, s.display_name, t.last_name, t.first_name, t.id',
            MemberOrder::StatusDescending => 's.sort_order IS NULL, s.sort_order DESC, s.display_name DESC, t.last_name, t.first_name, t.id',
        };
        $rows = $this->fetchAll(
            'Members not searched',
            sprintf('SELECT t.* FROM (%s) t LEFT JOIN members_status s ON s.id = t.status_id ORDER BY %s LIMIT %d OFFSET %d', $sql, $orderBy, max(0, $limit), max(0, $offset)),
            $parameters,
        );

        return null === $rows ? SearchMembersFailure::DatabaseFailed : array_map(self::withStatusOf(...), $rows);
    }

    #[\NoDiscard]
    public function countMembers(MemberFilter $filter): CountMembersFailure|int
    {
        [$sql, $parameters] = self::searchSql($filter, 'm.id', false);
        $rows = $this->fetchAll('Members not counted', 'SELECT COUNT(*) AS found FROM ('.$sql.') t', $parameters);

        return null === $rows ? CountMembersFailure::DatabaseFailed : (int) self::string($rows[0] ?? [], 'found');
    }

    #[\NoDiscard]
    public function memberNames(MemberFilter $filter): array|MemberNamesFailure
    {
        [$sql, $parameters] = self::searchSql($filter->withoutWords(), self::NAME_COLUMNS, false);
        $rows = $this->fetchAll('Member names not read', 'SELECT t.* FROM ('.$sql.') t ORDER BY t.last_name, t.first_name, t.id', $parameters);

        return null === $rows ? MemberNamesFailure::DatabaseFailed : array_map(self::withStatusOf(...), $rows);
    }

    #[\NoDiscard]
    public function findMember(string $id): FindMemberFailure|Member
    {
        $rows = $this->fetchAll('Member not read', 'SELECT '.self::COLUMNS.' FROM members_member m WHERE m.id = ?', [$id]);

        return match (true) {
            null === $rows => FindMemberFailure::DatabaseFailed,
            [] === $rows => FindMemberFailure::NotFound,
            default => self::memberOf($rows[0]),
        };
    }

    #[\NoDiscard]
    public function saveMember(Member $member, \DateTimeImmutable $createdAt): ?SaveMemberFailure
    {
        $saved = $this->execute(
            'Member not saved',
            'INSERT INTO members_member (id, first_name, last_name, created_at) VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE first_name = VALUES(first_name), last_name = VALUES(last_name)',
            [$member->id, $member->firstName, $member->lastName, $createdAt->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s')],
        );

        return $saved ? null : SaveMemberFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function createMember(Member $member, \DateTimeImmutable $createdAt, StatusChange $first): ?CreateMemberFailure
    {
        $connection = $this->persistence->connection();

        try {
            $connection->beginTransaction();
        } catch (DbalException $e) {
            $this->logger->error('Member not created', ['exception' => $e]);

            return CreateMemberFailure::DatabaseFailed;
        }
        $created = $this->saveMember($member, $createdAt) ?? $this->addStatusChange($member->id, $first);

        try {
            if (null === $created) {
                $connection->commit();

                return null;
            }
            $connection->rollBack();
        } catch (DbalException $e) {
            $this->logger->error('Member not created', ['exception' => $e]);
            if ($connection->isTransactionActive()) {
                try {
                    $connection->rollBack();
                } catch (DbalException) {
                    // The first error is the one to log.
                }
            }
        }

        return CreateMemberFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function linkUser(string $memberId, ?string $userRef): ?LinkUserFailure
    {
        return $this->execute('Account link not saved', 'UPDATE members_member SET user_ref = ? WHERE id = ?', [$userRef, $memberId]) ? null : LinkUserFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function saveDates(string $memberId, ?string $leftAt, ?string $diedAt): ?SaveDatesFailure
    {
        return $this->execute('Member dates not saved', 'UPDATE members_member SET left_at = ?, died_at = ? WHERE id = ?', [$leftAt, $diedAt, $memberId])
            ? null
            : SaveDatesFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function profileData(string $memberId): ProfileData|ProfileDataFailure
    {
        $rows = $this->fetchAll('Profile data not read', 'SELECT nickname, birth_date, birth_place, vita, email, mobile, phone, photo_type, email_confirmed_at, DATE(created_at) AS created_on, '.self::addressColumns().' FROM members_member WHERE id = ?', [$memberId]);
        if (null === $rows) {
            return ProfileDataFailure::DatabaseFailed;
        }
        $row = $rows[0] ?? [];

        return new ProfileData(
            self::optional($row, 'nickname'),
            self::optional($row, 'birth_date'),
            self::optional($row, 'birth_place'),
            self::optional($row, 'vita'),
            self::optional($row, 'email'),
            self::optional($row, 'mobile'),
            self::optional($row, 'phone'),
            self::addressesOf($row),
            self::optional($row, 'photo_type'),
            self::optional($row, 'email_confirmed_at'),
            self::optional($row, 'created_on'),
        );
    }

    #[\NoDiscard]
    public function saveProfileData(string $memberId, ProfileData $data): ?SaveProfileDataFailure
    {
        $assignments = ['nickname = ?', 'birth_date = ?', 'birth_place = ?', 'vita = ?', 'email = ?', 'email_confirmed_at = ?', 'mobile = ?', 'phone = ?'];
        $parameters = [$data->nickname, $data->birthDate, $data->birthPlace, $data->vita, $data->email, $data->emailConfirmedOn, $data->mobile, $data->phone];
        for ($slot = 1; $slot <= self::ADDRESS_SLOTS; ++$slot) {
            $address = $data->addresses[$slot - 1] ?? null;
            foreach (self::ADDRESS_PARTS as $part) {
                $assignments[] = "address{$slot}_{$part} = ?";
            }
            array_push(
                $parameters,
                $address?->label,
                $address?->supplement,
                $address?->street,
                $address?->houseNumber,
                $address?->postcode,
                $address?->city,
                $address?->region,
                $address?->country,
                null === $address?->latitude ? null : (string) $address->latitude,
                null === $address?->longitude ? null : (string) $address->longitude,
                $address?->confirmedOn,
            );
        }
        $parameters[] = $memberId;

        return $this->execute('Profile data not saved', 'UPDATE members_member SET '.implode(', ', $assignments).' WHERE id = ?', $parameters)
            ? null
            : SaveProfileDataFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function confirmAddress(string $memberId, int $index, string $day): ?ConfirmAddressFailure
    {
        if ($index < 0 || $index >= self::ADDRESS_SLOTS) {
            return null;
        }
        $slot = $index + 1;

        return $this->execute('Address not confirmed', "UPDATE members_member SET address{$slot}_confirmed_at = ? WHERE id = ? AND address{$slot}_label IS NOT NULL", [$day, $memberId])
            ? null
            : ConfirmAddressFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function confirmEmail(string $memberId, string $day): ?ConfirmEmailFailure
    {
        return $this->execute('E-mail address not confirmed', 'UPDATE members_member SET email_confirmed_at = ? WHERE id = ? AND email IS NOT NULL', [$day, $memberId])
            ? null
            : ConfirmEmailFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function savePhotoType(string $memberId, ?string $photoType): ?SavePhotoTypeFailure
    {
        return $this->execute('Photo type not saved', 'UPDATE members_member SET photo_type = ? WHERE id = ?', [$photoType, $memberId])
            ? null
            : SavePhotoTypeFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function deleteMember(string $id): ?DeleteMemberFailure
    {
        return $this->execute('Member not deleted', 'DELETE FROM members_member WHERE id = ?', [$id]) ? null : DeleteMemberFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function statusChanges(string $memberId): array|StatusChangesFailure
    {
        $rows = $this->fetchAll('Status changes not read', 'SELECT id, status_id, since FROM members_member_status WHERE member_id = ? ORDER BY since', [$memberId]);

        return null === $rows ? StatusChangesFailure::DatabaseFailed : array_map(
            static fn (array $row): StatusChange => new StatusChange(self::string($row, 'id'), self::string($row, 'status_id'), self::string($row, 'since')),
            $rows,
        );
    }

    #[\NoDiscard]
    public function statusChangesBetween(string $from, string $to): array|StatusChangesBetweenFailure
    {
        $rows = $this->fetchAll(
            'Status changes not read',
            'SELECT id, member_id, status_id, since FROM members_member_status WHERE since >= ? AND since < ? ORDER BY since, member_id',
            [$from, $to],
        );

        return null === $rows ? StatusChangesBetweenFailure::DatabaseFailed : array_map(
            static fn (array $row): array => [self::string($row, 'member_id'), new StatusChange(self::string($row, 'id'), self::string($row, 'status_id'), self::string($row, 'since'))],
            $rows,
        );
    }

    #[\NoDiscard]
    public function birthDates(): array|BirthDatesFailure
    {
        $rows = $this->fetchAll('Birth dates not read', 'SELECT id, birth_date FROM members_member WHERE birth_date IS NOT NULL');
        if (null === $rows) {
            return BirthDatesFailure::DatabaseFailed;
        }
        $dates = [];
        foreach ($rows as $row) {
            $dates[self::string($row, 'id')] = self::string($row, 'birth_date');
        }

        return $dates;
    }

    #[\NoDiscard]
    public function addStatusChange(string $memberId, StatusChange $change): ?AddStatusChangeFailure
    {
        $added = $this->execute('Status change not added', 'DELETE FROM members_member_status WHERE member_id = ? AND since = ?', [$memberId, $change->since])
            && $this->execute(
                'Status change not added',
                'INSERT INTO members_member_status (id, member_id, status_id, since) VALUES (?, ?, ?, ?)',
                [$change->id, $memberId, $change->statusId, $change->since],
            );

        return $added ? null : AddStatusChangeFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function updateStatusChange(string $memberId, StatusChange $change): ?UpdateStatusChangeFailure
    {
        $rows = $this->fetchAll('Status change not updated', 'SELECT 1 FROM members_member_status WHERE member_id = ? AND id = ?', [$memberId, $change->id]);
        if (null === $rows) {
            return UpdateStatusChangeFailure::DatabaseFailed;
        }
        if ([] === $rows) {
            return UpdateStatusChangeFailure::NotFound;
        }
        $updated = $this->execute(
            'Status change not updated',
            'UPDATE members_member_status SET status_id = ?, since = ? WHERE member_id = ? AND id = ?',
            [$change->statusId, $change->since, $memberId, $change->id],
        );

        return $updated ? null : UpdateStatusChangeFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function hasStatusChangeOn(string $memberId, string $since, string $excludedChangeId): bool|HasStatusChangeOnFailure
    {
        $rows = $this->fetchAll(
            'Status changes not read',
            'SELECT 1 FROM members_member_status WHERE member_id = ? AND since = ? AND id <> ? LIMIT 1',
            [$memberId, $since, $excludedChangeId],
        );

        return null === $rows ? HasStatusChangeOnFailure::DatabaseFailed : [] !== $rows;
    }

    #[\NoDiscard]
    public function removeStatusChange(string $memberId, string $changeId): ?RemoveStatusChangeFailure
    {
        return $this->execute('Status change not removed', 'DELETE FROM members_member_status WHERE member_id = ? AND id = ?', [$memberId, $changeId])
            ? null
            : RemoveStatusChangeFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function statuses(): array|StatusesFailure
    {
        $rows = $this->fetchAll('Statuses not read', 'SELECT * FROM members_status ORDER BY sort_order, display_name, id');

        return null === $rows ? StatusesFailure::DatabaseFailed : array_map(self::statusOf(...), $rows);
    }

    #[\NoDiscard]
    public function findStatus(string $id): FindStatusFailure|MemberStatus
    {
        $rows = $this->fetchAll('Status not read', 'SELECT * FROM members_status WHERE id = ?', [$id]);

        return match (true) {
            null === $rows => FindStatusFailure::DatabaseFailed,
            [] === $rows => FindStatusFailure::NotFound,
            default => self::statusOf($rows[0]),
        };
    }

    #[\NoDiscard]
    public function saveStatus(MemberStatus $status): ?SaveStatusFailure
    {
        $saved = $this->execute(
            'Status not saved',
            'INSERT INTO members_status (id, display_name, sort_order) VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), sort_order = VALUES(sort_order)',
            [$status->id, $status->displayName, $status->sortOrder],
        );

        return $saved ? null : SaveStatusFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function nextStatusSortOrder(): int|NextStatusSortOrderFailure
    {
        $rows = $this->fetchAll('Status order not read', 'SELECT COALESCE(MAX(sort_order) + 1, 0) AS next FROM members_status');
        if (null === $rows) {
            return NextStatusSortOrderFailure::DatabaseFailed;
        }

        return (int) self::string($rows[0] ?? throw new Unrecoverable('an aggregate query without GROUP BY returns one row'), 'next');
    }

    #[\NoDiscard]
    public function reorderStatuses(array $ids): ?ReorderStatusesFailure
    {
        $statuses = $this->statuses();
        if ($statuses instanceof StatusesFailure) {
            return ReorderStatusesFailure::DatabaseFailed;
        }
        $others = array_values(array_diff(array_map(static fn (MemberStatus $status): string => $status->id, $statuses), $ids));
        foreach ([...$ids, ...$others] as $position => $id) {
            if (!$this->execute('Statuses not reordered', 'UPDATE members_status SET sort_order = ? WHERE id = ?', [$position, $id])) {
                return ReorderStatusesFailure::DatabaseFailed;
            }
        }

        return null;
    }

    #[\NoDiscard]
    public function isStatusUsed(string $id): bool|IsStatusUsedFailure
    {
        $rows = $this->fetchAll('Status changes not read', 'SELECT 1 FROM members_member_status WHERE status_id = ? LIMIT 1', [$id]);

        return null === $rows ? IsStatusUsedFailure::DatabaseFailed : [] !== $rows;
    }

    #[\NoDiscard]
    public function deleteStatus(string $id): ?DeleteStatusFailure
    {
        return $this->execute('Status not deleted', 'DELETE FROM members_status WHERE id = ?', [$id]) ? null : DeleteStatusFailure::DatabaseFailed;
    }

    /**
     * The query of the members the filter finds, with the columns, the ID
     * of the status today as status_id, and with withRank word_rank: 0
     * if every word starts a word of a searched text, 1 otherwise. The
     * status condition needs status_id, so the query is a derived table:
     * select from it as t.
     *
     * Each word occurs in one of the searched texts (ADR 044); how well it
     * matches is decided in PHP. `LIKE` with the column collation ignores
     * case and accents; LikePatterns adds the other ß/ss spelling.
     *
     * @return array{string, list<string>}
     */
    private static function searchSql(MemberFilter $filter, string $columns, bool $withRank): array
    {
        $parameters = [$filter->today];
        $rank = '';
        if ($withRank) {
            $starts = ['1 = 1'];
            foreach ($filter->words as $word) {
                $starts[] = self::anyTextLike(LikePatterns::wordStart($word), $parameters);
            }
            $rank = ', CASE WHEN '.implode(' AND ', $starts).' THEN 0 ELSE 1 END AS word_rank';
        }

        $conditions = ['1 = 1'];
        if (!$filter->includesFormer) {
            $conditions[] = '(m.left_at IS NULL OR m.left_at > ?) AND (m.died_at IS NULL OR m.died_at > ?)';
            array_push($parameters, $filter->today, $filter->today);
        }
        foreach ($filter->words as $word) {
            $conditions[] = self::anyTextLike(LikePatterns::contains($word), $parameters);
        }
        foreach ($filter->excluded as $word) {
            $conditions[] = 'NOT '.self::anyTextLike(LikePatterns::contains($word), $parameters);
        }

        $status = $filter->status;
        $statusCondition = '1 = 1';
        if (null !== $status) {
            $options = [];
            if ([] !== $status->ids) {
                // Without IS NOT NULL, IN yields NULL for members without a
                // status, which NOT would not turn into true.
                $options[] = '(c.status_id IS NOT NULL AND c.status_id IN ('.implode(', ', array_fill(0, count($status->ids), '?')).'))';
                array_push($parameters, ...$status->ids);
            }
            if ($status->none) {
                $options[] = 'c.status_id IS NULL';
            }
            $statusCondition = [] === $options ? '1 = 0' : '('.implode(' OR ', $options).')';
            if ($status->negated) {
                $statusCondition = 'NOT '.$statusCondition;
            }
        }

        $sql = 'SELECT c.* FROM (
                SELECT '.$columns.', (
                    SELECT h.status_id FROM members_member_status h
                    WHERE h.member_id = m.id AND h.since <= ?
                    ORDER BY h.since DESC LIMIT 1
                ) AS status_id'.$rank.'
                FROM members_member m
                WHERE '.implode(' AND ', $conditions).'
            ) c
            WHERE '.$statusCondition;

        return [$sql, $parameters];
    }

    /**
     * A condition that holds if one of the searched texts matches one of
     * the patterns, with the patterns appended to the parameters.
     *
     * @param list<string> $patterns
     * @param list<string> $parameters
     */
    private static function anyTextLike(array $patterns, array &$parameters): string
    {
        $alternatives = [];
        foreach (self::SEARCHED_TEXTS as $text) {
            foreach ($patterns as $pattern) {
                $alternatives[] = $text.' LIKE ?';
                $parameters[] = $pattern;
            }
        }

        return '('.implode(' OR ', $alternatives).')';
    }

    /**
     * @param array<string, mixed> $row
     *
     * @return array{Member, ?string}
     */
    private static function withStatusOf(array $row): array
    {
        return [self::memberOf($row), null === $row['status_id'] ? null : self::string($row, 'status_id')];
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function memberOf(array $row): Member
    {
        return new Member(
            self::string($row, 'id'),
            self::string($row, 'first_name'),
            self::string($row, 'last_name'),
            self::optional($row, 'user_ref'),
            self::optional($row, 'left_at'),
            self::optional($row, 'died_at'),
            self::optional($row, 'joined_on'),
            self::optional($row, 'nickname'),
            null !== self::optional($row, 'photo_type'),
        );
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function optional(array $row, string $column): ?string
    {
        return null === ($row[$column] ?? null) ? null : self::string($row, $column);
    }

    /**
     * A text column in which an empty text means none.
     *
     * @param array<string, mixed> $row
     */
    private static function filled(array $row, string $column): ?string
    {
        $text = self::optional($row, $column);

        return '' === $text ? null : $text;
    }

    /**
     * The filled address slots of a row that selects addressColumns().
     *
     * @param array<string, mixed> $row
     *
     * @return list<Address>
     */
    private static function addressesOf(array $row): array
    {
        $addresses = [];
        for ($slot = 1; $slot <= self::ADDRESS_SLOTS; ++$slot) {
            $label = self::optional($row, "address{$slot}_label");
            if (null !== $label) {
                $latitude = self::optional($row, "address{$slot}_latitude");
                $longitude = self::optional($row, "address{$slot}_longitude");
                $addresses[] = new Address(
                    $label,
                    self::optional($row, "address{$slot}_supplement"),
                    self::optional($row, "address{$slot}_street") ?? '',
                    self::optional($row, "address{$slot}_house_number"),
                    self::optional($row, "address{$slot}_postcode") ?? '',
                    self::optional($row, "address{$slot}_city") ?? '',
                    self::optional($row, "address{$slot}_region"),
                    self::optional($row, "address{$slot}_country") ?? '',
                    null === $latitude ? null : (float) $latitude,
                    null === $longitude ? null : (float) $longitude,
                    self::optional($row, "address{$slot}_confirmed_at"),
                );
            }
        }

        return $addresses;
    }

    private static function addressColumns(): string
    {
        $columns = [];
        for ($slot = 1; $slot <= self::ADDRESS_SLOTS; ++$slot) {
            foreach (self::ADDRESS_PARTS as $part) {
                $columns[] = "address{$slot}_{$part}";
            }
        }

        return implode(', ', $columns);
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function statusOf(array $row): MemberStatus
    {
        return new MemberStatus(self::string($row, 'id'), self::string($row, 'display_name'), (int) self::string($row, 'sort_order'));
    }

    /**
     * A column the queries above select and the schema declares NOT NULL,
     * or a nullable one they check for null first.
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
     * @param string                $action     what failed, for the log, such as "Member not saved"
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
     * @param string                $action     what failed, for the log, such as "Member not read"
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
