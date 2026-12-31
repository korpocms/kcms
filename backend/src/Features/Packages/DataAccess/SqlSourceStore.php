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
use Kcms\Features\Packages\Domain\Model\SourceCheck;
use Kcms\Features\Packages\Domain\Model\SourceTrust;
use Kcms\Features\Packages\Domain\Ports\AllSourcesFailure;
use Kcms\Features\Packages\Domain\Ports\RecordCheckFailure;
use Kcms\Features\Packages\Domain\Ports\SourceStore;
use Psr\Log\LoggerInterface;
use Random\RandomException;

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

    #[\NoDiscard]
    public function all(): AllSourcesFailure|array
    {
        $failure = $this->addConfiguredSources();
        if (null !== $failure) {
            return $failure;
        }

        $rows = $this->persistence->fetchAll('SELECT * FROM '.self::TABLE.' ORDER BY official DESC, url');
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Repository sources not read', ['failure' => $rows]);

            return AllSourcesFailure::DatabaseFailed;
        }

        $sources = [];
        foreach ($rows as $row) {
            $source = $this->source($row);
            if (null === $source) {
                return AllSourcesFailure::CorruptRecord;
            }
            $sources[] = $source;
        }

        return $sources;
    }

    #[\NoDiscard]
    public function recordCheck(string $sourceId, SourceTrust $trust, \DateTimeImmutable $checkedAt, ?string $error): ?RecordCheckFailure
    {
        // GREATEST keeps the accepted state from going back, whatever a caller passes.
        $updated = $this->persistence->executeStatement(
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
        if ($updated instanceof ExecuteStatementFailure) {
            $this->logger->error('Repository check not recorded', ['source' => $sourceId, 'failure' => $updated]);

            return RecordCheckFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    private function addConfiguredSources(): ?AllSourcesFailure
    {
        $read = $this->configuration->read(self::CONFIGURATION);
        if ($read instanceof ReadConfigurationFailure) {
            $this->logger->error('Repository sources not configured', ['failure' => $read]);

            return match (true) {
                $read instanceof ConfigurationFileError => AllSourcesFailure::ConfigurationUnreadable,
                $read instanceof ConfigurationMalformed => AllSourcesFailure::ConfigurationInvalid,
            };
        }
        $sources = $read->values['sources'] ?? [];
        if (!is_array($sources)) {
            $this->logger->error('Repository sources not configured', ['failure' => AllSourcesFailure::ConfigurationInvalid, 'entry' => 'sources']);

            return AllSourcesFailure::ConfigurationInvalid;
        }
        foreach ($sources as $position => $source) {
            if (!is_array($source) || !is_string($source['url'] ?? null) || !is_string($source['repository'] ?? null) || !is_string($source['rootPublicKey'] ?? null)) {
                // Each source needs "url", "repository", and "rootPublicKey".
                $this->logger->error('Repository sources not configured', ['failure' => AllSourcesFailure::ConfigurationInvalid, 'entry' => 'sources', 'position' => $position]);

                return AllSourcesFailure::ConfigurationInvalid;
            }
            $failure = $this->addConfiguredSource($source['url'], $source['repository'], $source['rootPublicKey'], (bool) ($source['official'] ?? false));
            if (null !== $failure) {
                return $failure;
            }
        }

        return null;
    }

    #[\NoDiscard]
    private function addConfiguredSource(string $url, string $repository, string $rootPublicKey, bool $official): ?AllSourcesFailure
    {
        $rows = $this->persistence->fetchAll('SELECT id, root_public_key FROM '.self::TABLE.' WHERE url = ?', [$url]);
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Repository source not read', ['url' => $url, 'failure' => $rows]);

            return AllSourcesFailure::DatabaseFailed;
        }
        if ([] === $rows) {
            $id = $this->newId();
            if (null === $id) {
                return AllSourcesFailure::RandomnessFailed;
            }

            return $this->execute(
                'INSERT INTO '.self::TABLE.' (id, url, repository, root_public_key, official, highest_sequence, highest_key_version) VALUES (?, ?, ?, ?, ?, 0, 0)',
                [$id, $url, $repository, $rootPublicKey, $official ? 1 : 0],
            );
        }
        if (($rows[0]['root_public_key'] ?? null) !== $rootPublicKey) {
            $this->logger->warning('Repository root key replaced from the configuration', ['url' => $url]);
            $failure = $this->execute(
                'UPDATE '.self::TABLE.' SET root_public_key = ?, highest_sequence = 0, highest_key_version = 0 WHERE url = ?',
                [$rootPublicKey, $url],
            );
            if (null !== $failure) {
                return $failure;
            }
        }

        return $this->execute(
            'UPDATE '.self::TABLE.' SET repository = ?, official = ? WHERE url = ?',
            [$repository, $official ? 1 : 0, $url],
        );
    }

    private function newId(): ?string
    {
        try {
            $bytes = random_bytes(16);
        } catch (RandomException $e) {
            $this->logger->error('Repository source id not generated', ['exception' => $e]);

            return null;
        }
        $bytes[6] = chr((ord($bytes[6]) & 0x0F) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3F) | 0x80);

        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
    }

    /**
     * @param array<string, mixed> $row
     */
    private function source(array $row): ?RepositorySource
    {
        $id = $row['id'] ?? null;
        $url = $row['url'] ?? null;
        $repository = $row['repository'] ?? null;
        $rootPublicKey = $row['root_public_key'] ?? null;
        $sequence = $row['highest_sequence'] ?? null;
        $keyVersion = $row['highest_key_version'] ?? null;
        $checkedAt = $row['checked_at'] ?? null;
        $checkTime = is_string($checkedAt) ? \DateTimeImmutable::createFromFormat(self::TIME_FORMAT, $checkedAt, new \DateTimeZone('UTC')) : null;
        if (!is_string($id) || !is_string($url) || !is_string($repository) || !is_string($rootPublicKey)
            || !(is_int($sequence) || is_string($sequence)) || !(is_int($keyVersion) || is_string($keyVersion)) || false === $checkTime) {
            $this->logger->error('Repository source not read', ['failure' => AllSourcesFailure::CorruptRecord, 'table' => self::TABLE, 'id' => is_string($id) ? $id : null]);

            return null;
        }

        return new RepositorySource(
            $id,
            $url,
            $repository,
            (bool) ($row['official'] ?? false),
            new SourceTrust($rootPublicKey, (int) $sequence, (int) $keyVersion),
            null === $checkTime ? null : new SourceCheck($checkTime, null !== ($row['last_error'] ?? null)),
        );
    }

    /**
     * @param list<null|int|string> $parameters
     */
    #[\NoDiscard]
    private function execute(string $sql, array $parameters): ?AllSourcesFailure
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);
        if ($affected instanceof ExecuteStatementFailure) {
            $this->logger->error('Repository source not saved', ['failure' => $affected]);

            return AllSourcesFailure::DatabaseFailed;
        }

        return null;
    }
}
