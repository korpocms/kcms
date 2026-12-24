<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the tables of the performance measurement (ADR 045).
 *
 * performance_hourly holds one row per hour (UTC) and operation key with
 * the summed figures of its requests and a histogram of their total
 * duration; the bucket columns are named by their upper bound in ms.
 * performance_peak holds the most parallel requests per hour, and
 * performance_check the single row with the last hour the production
 * check has judged. Durations are in ms, memory in KiB. Rows of the
 * first two expire with the scheduler's expiry job (ADR 033).
 */
final class Version20261226000000 extends AbstractMigration
{
    private const string OPTIONS = 'DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB';

    public function getDescription(): string
    {
        return 'Create the performance tables';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE performance_hourly (
            hour DATETIME NOT NULL,
            operation VARCHAR(80) NOT NULL,
            requests INT UNSIGNED NOT NULL,
            status_2xx INT UNSIGNED NOT NULL,
            status_3xx INT UNSIGNED NOT NULL,
            status_4xx INT UNSIGNED NOT NULL,
            status_5xx INT UNSIGNED NOT NULL,
            duration_sum BIGINT UNSIGNED NOT NULL,
            duration_max INT UNSIGNED NOT NULL,
            bucket_25 INT UNSIGNED NOT NULL,
            bucket_50 INT UNSIGNED NOT NULL,
            bucket_100 INT UNSIGNED NOT NULL,
            bucket_200 INT UNSIGNED NOT NULL,
            bucket_300 INT UNSIGNED NOT NULL,
            bucket_500 INT UNSIGNED NOT NULL,
            bucket_1000 INT UNSIGNED NOT NULL,
            bucket_2000 INT UNSIGNED NOT NULL,
            bucket_5000 INT UNSIGNED NOT NULL,
            bucket_over INT UNSIGNED NOT NULL,
            database_sum BIGINT UNSIGNED NOT NULL,
            queries_sum BIGINT UNSIGNED NOT NULL,
            memory_max INT UNSIGNED NOT NULL,
            expires_at DATETIME NOT NULL,
            PRIMARY KEY (hour, operation),
            INDEX performance_hourly_expires_at (expires_at)
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE performance_peak (
            hour DATETIME NOT NULL,
            parallel_max SMALLINT UNSIGNED NOT NULL,
            expires_at DATETIME NOT NULL,
            PRIMARY KEY (hour),
            INDEX performance_peak_expires_at (expires_at)
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE performance_check (
            id TINYINT UNSIGNED NOT NULL,
            checked_until DATETIME NOT NULL,
            PRIMARY KEY (id),
            CONSTRAINT performance_check_single_row CHECK (id = 1)
        ) '.self::OPTIONS);
    }

    public function down(Schema $schema): void
    {
        foreach (['performance_check', 'performance_peak', 'performance_hourly'] as $table) {
            $this->addSql('DROP TABLE '.$table);
        }
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
