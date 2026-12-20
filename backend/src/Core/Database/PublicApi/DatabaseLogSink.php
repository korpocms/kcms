<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Doctrine\DBAL\ParameterType;
use Kcms\Core\Logging\PublicApi\LogEntry;
use Kcms\Core\Logging\PublicApi\LogSink;

/**
 * Stores log entries in the table core_log (ADR 035). App/Composition
 * passes it to the log as its sink.
 */
final readonly class DatabaseLogSink implements LogSink
{
    public const string TABLE = 'core_log';

    private const string TIME_FORMAT = 'Y-m-d H:i:s';

    public function __construct(private Persistence $persistence) {}

    public function write(array $entries): void
    {
        if ([] === $entries) {
            return;
        }
        $connection = $this->persistence->connection();

        // Entries are written outside the request's transactions, so a
        // rollback cannot remove them. A transaction still open at the end
        // of a request would be rolled back anyway when PHP closes the
        // connection.
        while ($connection->isTransactionActive()) {
            $connection->rollBack();
        }

        $connection->transactional(static function ($connection) use ($entries): void {
            foreach ($entries as $entry) {
                $connection->insert(self::TABLE, self::row($entry), [
                    'context' => ParameterType::STRING,
                    'params' => ParameterType::STRING,
                ]);
            }
        });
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
        return json_encode(
            [] === $values ? new \stdClass() : $values,
            JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE,
        );
    }
}
