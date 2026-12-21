<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

/**
 * A table whose rows expire (ADR 033): a row whose expiry column lies in
 * the past is deleted by the scheduler's expiry job. Features declare
 * their expiring tables; App/Composition registers the declarations.
 * Reads must still ignore expired rows, because the job may run late.
 */
final readonly class ExpiringTable
{
    private const string IDENTIFIER = '/^[a-z][a-z0-9_]{0,63}$/';

    public function __construct(
        public string $table,
        public string $expiryColumn = 'expires_at',
    ) {
        // The names become part of SQL statements, so only plain
        // identifiers are accepted.
        foreach ([$table, $expiryColumn] as $name) {
            if (1 !== preg_match(self::IDENTIFIER, $name)) {
                throw new \InvalidArgumentException(sprintf('Invalid table or column name "%s".', $name));
            }
        }
    }
}
