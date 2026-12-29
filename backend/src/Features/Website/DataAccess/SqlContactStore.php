<?php

declare(strict_types=1);

namespace Kcms\Features\Website\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Website\Domain\Model\ContactSettings;
use Kcms\Features\Website\Domain\Model\SubmissionCount;
use Kcms\Features\Website\Domain\Ports\AddSubmissionFailure;
use Kcms\Features\Website\Domain\Ports\ContactStore;
use Kcms\Features\Website\Domain\Ports\RemoveSubmissionFailure;
use Kcms\Features\Website\Domain\Ports\SaveEmailFailure;
use Kcms\Features\Website\Domain\Ports\SettingsFailure;
use Psr\Log\LoggerInterface;
use Random\RandomException;

/**
 * The contact columns of website_settings and the rows of
 * website_form_submission.
 */
final readonly class SqlContactStore implements ContactStore
{
    private const string DATE_TIME = 'Y-m-d H:i:s';

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function settings(): ContactSettings|SettingsFailure
    {
        $settings = $this->read();
        if ($settings instanceof SettingsFailure || '' !== $settings->formKey) {
            return $settings;
        }

        try {
            $key = bin2hex(random_bytes(32));
        } catch (RandomException) {
            return SettingsFailure::RandomnessFailed;
        }
        // Of two first requests at the same time, one stores its key and
        // both read that one.
        $saved = $this->persistence->executeStatement('UPDATE website_settings SET form_key = ? WHERE id = 1 AND form_key IS NULL', [$key]);
        if ($saved instanceof ExecuteStatementFailure) {
            $this->logger->error('Form key not saved', ['failure' => $saved]);

            return SettingsFailure::DatabaseFailed;
        }

        $settings = $this->read();
        if ($settings instanceof ContactSettings && '' === $settings->formKey) {
            $this->logger->error('Settings row of the website missing');

            return SettingsFailure::DatabaseFailed;
        }

        return $settings;
    }

    #[\NoDiscard]
    public function saveEmail(?string $email): ?SaveEmailFailure
    {
        $saved = $this->persistence->executeStatement('UPDATE website_settings SET contact_email = ? WHERE id = 1', [$email]);
        if ($saved instanceof ExecuteStatementFailure) {
            $this->logger->error('Contact address not saved', ['failure' => $saved]);

            return SaveEmailFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function addSubmission(string $clientHash, \DateTimeImmutable $now, \DateTimeImmutable $expiresAt): AddSubmissionFailure|SubmissionCount
    {
        $added = $this->persistence->executeStatement(
            'INSERT INTO website_form_submission (client_hash, expires_at) VALUES (?, ?)',
            [$clientHash, self::stored($expiresAt)],
        );
        $rows = $added instanceof ExecuteStatementFailure ? [] : $this->persistence->fetchAll(
            'SELECT LAST_INSERT_ID() AS id, COUNT(*) AS overall, MIN(expires_at) AS overall_ends,
                COUNT(CASE WHEN client_hash = ? THEN 1 END) AS of_client, MIN(CASE WHEN client_hash = ? THEN expires_at END) AS client_ends
            FROM website_form_submission WHERE expires_at > ?',
            [$clientHash, $clientHash, self::stored($now)],
        );
        if ($added instanceof ExecuteStatementFailure || $rows instanceof FetchAllFailure) {
            $this->logger->error('Contact form message not counted', ['failure' => $added instanceof ExecuteStatementFailure ? $added : $rows]);

            return AddSubmissionFailure::DatabaseFailed;
        }
        $row = $rows[0] ?? [];

        return new SubmissionCount(
            (int) self::string($row, 'id'),
            (int) self::string($row, 'of_client'),
            (int) self::string($row, 'overall'),
            self::dateTime($row, 'client_ends'),
            self::dateTime($row, 'overall_ends'),
        );
    }

    #[\NoDiscard]
    public function removeSubmission(int $id): ?RemoveSubmissionFailure
    {
        $removed = $this->persistence->executeStatement('DELETE FROM website_form_submission WHERE id = ?', [$id]);
        if ($removed instanceof ExecuteStatementFailure) {
            $this->logger->error('Refused contact form message still counted', ['failure' => $removed]);

            return RemoveSubmissionFailure::DatabaseFailed;
        }

        return null;
    }

    /**
     * The settings, with an empty form key while there is none.
     */
    #[\NoDiscard]
    private function read(): ContactSettings|SettingsFailure
    {
        $rows = $this->persistence->fetchAll('SELECT contact_email, form_key FROM website_settings WHERE id = 1');
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Contact settings not read', ['failure' => $rows]);

            return SettingsFailure::DatabaseFailed;
        }
        $email = $rows[0]['contact_email'] ?? null;
        $key = $rows[0]['form_key'] ?? null;

        return new ContactSettings(is_string($email) && '' !== $email ? $email : null, is_string($key) ? $key : '');
    }

    private static function stored(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(new \DateTimeZone('UTC'))->format(self::DATE_TIME);
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function dateTime(array $row, string $column): \DateTimeImmutable
    {
        $value = \DateTimeImmutable::createFromFormat('!'.self::DATE_TIME, self::string($row, $column), new \DateTimeZone('UTC'));
        if (false === $value) {
            throw new Unrecoverable("{$column} is a DATETIME: the row just inserted has one");
        }

        return $value;
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function string(array $row, string $column): string
    {
        $value = $row[$column] ?? null;
        if (!is_scalar($value)) {
            throw new Unrecoverable("{$column} is a scalar value: the query selects it and counts at least the row just inserted");
        }

        return (string) $value;
    }
}
