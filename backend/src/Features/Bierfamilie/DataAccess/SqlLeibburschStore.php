<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Bierfamilie\Domain\Model\LeibburschLink;
use Kcms\Features\Bierfamilie\Domain\Ports\DeleteLinkFailure;
use Kcms\Features\Bierfamilie\Domain\Ports\DeleteMemberLinksFailure;
use Kcms\Features\Bierfamilie\Domain\Ports\LeibburschStore;
use Kcms\Features\Bierfamilie\Domain\Ports\LinksBetweenFailure;
use Kcms\Features\Bierfamilie\Domain\Ports\LinksOfFailure;
use Kcms\Features\Bierfamilie\Domain\Ports\SaveLinkFailure;
use Psr\Log\LoggerInterface;

/**
 * The rows of bierfamilie_leibbursch, read and written with plain SQL.
 *
 * A failed statement is logged here, with the details the failures leave
 * out.
 */
final readonly class SqlLeibburschStore implements LeibburschStore
{
    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function linksOf(string $memberRef): array|LinksOfFailure
    {
        $rows = $this->persistence->fetchAll(
            'SELECT member_ref, leibbursch_ref, since FROM bierfamilie_leibbursch
            WHERE member_ref = ? OR leibbursch_ref = ? ORDER BY since, member_ref',
            [$memberRef, $memberRef],
        );
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Bierfamilie of a member not read', ['failure' => $rows]);

            return LinksOfFailure::DatabaseFailed;
        }

        return array_map(self::linkOf(...), $rows);
    }

    #[\NoDiscard]
    public function linksBetween(string $from, string $to): array|LinksBetweenFailure
    {
        $rows = $this->persistence->fetchAll(
            'SELECT member_ref, leibbursch_ref, since FROM bierfamilie_leibbursch
            WHERE since >= ? AND since < ? ORDER BY since, member_ref',
            [$from, $to],
        );
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Leibbursch links not read', ['failure' => $rows]);

            return LinksBetweenFailure::DatabaseFailed;
        }

        return array_map(self::linkOf(...), $rows);
    }

    #[\NoDiscard]
    public function save(LeibburschLink $link): ?SaveLinkFailure
    {
        return $this->execute(
            'Leibbursch not saved',
            'INSERT INTO bierfamilie_leibbursch (member_ref, leibbursch_ref, since) VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE leibbursch_ref = VALUES(leibbursch_ref), since = VALUES(since)',
            [$link->memberRef, $link->leibburschRef, $link->since],
        ) ? null : SaveLinkFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function delete(string $memberRef): ?DeleteLinkFailure
    {
        return $this->execute('Leibbursch not removed', 'DELETE FROM bierfamilie_leibbursch WHERE member_ref = ?', [$memberRef])
            ? null
            : DeleteLinkFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function deleteMember(string $memberRef): ?DeleteMemberLinksFailure
    {
        return $this->execute('Bierfamilie of a member not removed', 'DELETE FROM bierfamilie_leibbursch WHERE member_ref = ? OR leibbursch_ref = ?', [$memberRef, $memberRef])
            ? null
            : DeleteMemberLinksFailure::DatabaseFailed;
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function linkOf(array $row): LeibburschLink
    {
        $memberRef = $row['member_ref'] ?? null;
        $leibburschRef = $row['leibbursch_ref'] ?? null;
        $since = $row['since'] ?? null;
        if (!is_string($memberRef) || !is_string($leibburschRef) || !is_string($since)) {
            throw new Unrecoverable('the columns of bierfamilie_leibbursch are strings: the query selects them and the schema declares them NOT NULL');
        }

        return new LeibburschLink($memberRef, $leibburschRef, $since);
    }

    /**
     * @param string       $action     what failed, for the log, such as "Leibbursch not saved"
     * @param list<string> $parameters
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
}
