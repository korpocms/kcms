<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * The migrations of one owner with their own history table (ADR 007):
 * core_migrations for the core release.
 *
 * The history table and the namespace are fixed by the code, so an
 * invalid one is a bug.
 */
final readonly class MigrationSet
{
    public const string CORE_HISTORY_TABLE = 'core_migrations';

    public const string CORE_NAMESPACE = 'Kcms\Migrations\Core';

    /**
     * @param non-empty-string $historyTable
     */
    public function __construct(
        public string $historyTable,
        public string $namespace,
        public string $directory,
    ) {
        if (1 !== preg_match('/^[a-z][a-z0-9_]*$/', $historyTable) || strlen($historyTable) > 64) {
            throw new Unrecoverable(sprintf('Migration history tables are lower-case table names, but "%s" is not.', $historyTable));
        }
        if (1 !== preg_match('/^[A-Za-z_][A-Za-z0-9_]*(\\\[A-Za-z_][A-Za-z0-9_]*)*$/', $namespace)) {
            throw new Unrecoverable(sprintf('Migration namespaces are PHP namespaces, but "%s" is not.', $namespace));
        }
    }

    /**
     * The migrations of the core release: backend/migrations/Core of the
     * active code release, covering the tables of all core modules and
     * features, which ship together.
     */
    public static function core(InstallationPaths $paths): self
    {
        return new self(self::CORE_HISTORY_TABLE, self::CORE_NAMESPACE, $paths->backendDirectory().'/migrations/Core');
    }
}
