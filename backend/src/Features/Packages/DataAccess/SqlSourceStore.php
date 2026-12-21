<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Configuration\PublicApi\ConfigurationFileError;
use Kcms\Core\Configuration\PublicApi\ConfigurationMalformed;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\ReadConfigurationFailure;
use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Packages\Domain\Model\RepositorySource;
use Kcms\Features\Packages\Domain\Model\SourceTrust;
use Kcms\Features\Packages\Domain\Ports\SourceStore;
use Psr\Log\LoggerInterface;

/**
 * The rows of packages_source, read and written with plain SQL.
 *
 * Until administrators can manage sources, they come from
 * config/repositories.php (proposed overnight, pending review):
 *
 *     ['sources' => [['url' => 'https://…/', 'repository' => 'kcms-official',
 *                     'rootPublicKey' => '<Base64>', 'official' => true]]]
 *
 * A configured source is added on first read, keyed by its URL. If its
 * root key changes, the stored key is replaced and the accepted sequence
 * and key version start again at zero, because they belong to the old
 * key. The update lab writes this file with its generated test key; the
 * official root key is never part of the code.
 */
final readonly class SqlSourceStore implements SourceStore
{
    public const string TABLE = 'packages_source';

    public const string CONFIGURATION = 'repositories';

    private const string TIME_FORMAT = 'Y-m-d H:i:s';

    public function __construct(
        private Persistence $persistence,
        private ConfigurationStore $configuration,
        private LoggerInterface $logger,
    ) {}

    public function all(): array
    {
        $this->addConfiguredSources();

        return array_map(
            static fn (array $row): RepositorySource => new RepositorySource(
                self::string($row, 'id'),
                self::string($row, 'url'),
                self::string($row, 'repository'),
                (bool) $row['official'],
                new SourceTrust(self::string($row, 'root_public_key'), (int) self::scalar($row, 'highest_sequence'), (int) self::scalar($row, 'highest_key_version')),
            ),
            $this->fetchAll('SELECT * FROM '.self::TABLE.' ORDER BY official DESC, url'),
        );
    }

    public function recordCheck(string $sourceId, SourceTrust $trust, \DateTimeImmutable $checkedAt, ?string $error): void
    {
        // GREATEST keeps the accepted state from going back, whatever a caller passes.
        $this->executeStatement(
            'UPDATE '.self::TABLE.' SET highest_sequence = GREATEST(highest_sequence, ?), highest_key_version = GREATEST(highest_key_version, ?),'
            .' checked_at = ?, last_error = ? WHERE id = ? AND root_public_key = ?',
            [
                $trust->highestSequence,
                $trust->highestKeyVersion,
                $checkedAt->setTimezone(new \DateTimeZone('UTC'))->format(self::TIME_FORMAT),
                null === $error ? null : mb_substr($error, 0, 255),
                $sourceId,
                $trust->rootPublicKey,
            ],
        );
    }

    private function addConfiguredSources(): void
    {
        $read = $this->configuration->read(self::CONFIGURATION);
        if ($read instanceof ReadConfigurationFailure) {
            // Transitional (ADR 037): Features/Packages is migrated in a later slice.
            throw match (true) {
                $read instanceof ConfigurationFileError => new \RuntimeException('Cannot read the configuration file repositories.php.'),
                $read instanceof ConfigurationMalformed => new \UnexpectedValueException(sprintf('Invalid configuration file repositories.php: %s at line %d.', $read->error->name, $read->line)),
            };
        }
        $sources = $read->values['sources'] ?? [];
        if (!is_array($sources)) {
            throw new \UnexpectedValueException('The configuration file repositories.php has no valid "sources" entry.');
        }
        foreach ($sources as $source) {
            if (!is_array($source) || !is_string($source['url'] ?? null) || !is_string($source['repository'] ?? null) || !is_string($source['rootPublicKey'] ?? null)) {
                throw new \UnexpectedValueException('Each source in repositories.php needs "url", "repository", and "rootPublicKey".');
            }
            $official = (bool) ($source['official'] ?? false);
            $rows = $this->fetchAll('SELECT id, root_public_key FROM '.self::TABLE.' WHERE url = ?', [$source['url']]);
            if ([] === $rows) {
                $this->executeStatement(
                    'INSERT INTO '.self::TABLE.' (id, url, repository, root_public_key, official, highest_sequence, highest_key_version) VALUES (?, ?, ?, ?, ?, 0, 0)',
                    [self::newId(), $source['url'], $source['repository'], $source['rootPublicKey'], $official ? 1 : 0],
                );

                continue;
            }
            if (($rows[0]['root_public_key'] ?? null) !== $source['rootPublicKey']) {
                $this->logger->warning('Repository root key replaced from the configuration', ['url' => $source['url']]);
                $this->executeStatement(
                    'UPDATE '.self::TABLE.' SET root_public_key = ?, highest_sequence = 0, highest_key_version = 0 WHERE url = ?',
                    [$source['rootPublicKey'], $source['url']],
                );
            }
            $this->executeStatement(
                'UPDATE '.self::TABLE.' SET repository = ?, official = ? WHERE url = ?',
                [$source['repository'], $official ? 1 : 0, $source['url']],
            );
        }
    }

    private static function newId(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0F) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3F) | 0x80);

        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function string(array $row, string $column): string
    {
        return is_string($row[$column] ?? null) ? $row[$column] : throw new \UnexpectedValueException(sprintf('Invalid column %s in %s.', $column, self::TABLE));
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function scalar(array $row, string $column): int|string
    {
        $value = $row[$column] ?? null;

        return is_int($value) || is_string($value) ? $value : throw new \UnexpectedValueException(sprintf('Invalid column %s in %s.', $column, self::TABLE));
    }

    /**
     * @param list<null|int|string> $parameters
     */
    private function executeStatement(string $sql, array $parameters = []): int
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);
        if ($affected instanceof ExecuteStatementFailure) {
            // Transitional (ADR 037): Features/Packages is migrated in a later slice.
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
            // Transitional (ADR 037): Features/Packages is migrated in a later slice.
            throw new \RuntimeException(sprintf('Database query failed: SQLSTATE %s, error %d.', $rows->sqlState ?? 'unknown', $rows->errorCode));
        }

        return $rows;
    }
}
