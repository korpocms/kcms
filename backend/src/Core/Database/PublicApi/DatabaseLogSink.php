<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Doctrine\DBAL\Exception as DbalException;
use Doctrine\DBAL\Exception\ConnectionException;
use Doctrine\DBAL\ParameterType;
use Kcms\Core\Logging\PublicApi\LogEntry;
use Kcms\Core\Logging\PublicApi\LogSink;
use Kcms\Core\Logging\PublicApi\WriteLogFailure;
use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * Stores log entries in the table core_log (ADR 035). App/Composition
 * passes it to the log as its sink.
 */
final readonly class DatabaseLogSink implements LogSink
{
    public const string TABLE = 'core_log';

    private const string TIME_FORMAT = 'Y-m-d H:i:s';

    public function __construct(private Persistence $persistence) {}

    #[\NoDiscard]
    public function write(array $entries): ?WriteLogFailure
    {
        if ([] === $entries) {
            return null;
        }
        $rows = array_map(self::row(...), $entries);
        $connection = $this->persistence->connection();

        try {
            // Entries are written outside the request's transactions, so a
            // rollback cannot remove them. A transaction still open at the
            // end of a request would be rolled back anyway when PHP closes
            // the connection.
            while ($connection->isTransactionActive()) {
                $connection->rollBack();
            }

            // Not Connection::transactional(): it rethrows any Throwable,
            // which would hide the DBAL exceptions caught here.
            $connection->beginTransaction();
            $committed = false;

            try {
                foreach ($rows as $row) {
                    $connection->insert(self::TABLE, $row, [
                        'context' => ParameterType::STRING,
                        'params' => ParameterType::STRING,
                    ]);
                }
                $connection->commit();
                $committed = true;
            } finally {
                if (!$committed && $connection->isTransactionActive()) {
                    $connection->rollBack();
                }
            }
        } catch (ConnectionException) {
            return WriteLogFailure::StoreUnreachable;
        } catch (DbalException) {
            return WriteLogFailure::EntriesRefused;
        }

        return null;
    }

    /**
     * @return array<string, null|string>
     */
    private static function row(LogEntry $entry): array
    {
        $utc = new \DateTimeZone('UTC');

        return [
            'time' => $entry->time->setTimezone($utc)->format(self::TIME_FORMAT),
            'level' => $entry->level,
            'channel' => $entry->channel,
            'message' => $entry->message,
            'context' => self::json($entry->context),
            'event' => $entry->event,
            'params' => null === $entry->event ? null : self::json($entry->params),
            'actor' => $entry->actor,
            'correlation' => $entry->correlation,
            'expires_at' => $entry->expiresAt->setTimezone($utc)->format(self::TIME_FORMAT),
        ];
    }

    /**
     * @param array<string, mixed> $values
     */
    private static function json(array $values): string
    {
        try {
            return json_encode(
                [] === $values ? new \stdClass() : $values,
                JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE,
            );
        } catch (\JsonException $e) {
            throw new Unrecoverable('the log normalizes context and parameters to values JSON can encode', $e);
        }
    }
}
