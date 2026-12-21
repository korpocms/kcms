<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\App\Presentation\PublicPlaceholderPage;
use Kcms\Core\Configuration\PublicApi\InstanceOriginsFailure;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Database\PublicApi\PendingMigrationsFailure;
use Kcms\Core\Http\PublicApi\Request;

/**
 * The smoke test of the first request on new code after an update
 * (ADR 017), in-process and without HTTP requests to the instance
 * (ADR 024): the database connects, the migration versions of the core
 * match the code, an API operation dispatches, and the public page
 * renders.
 *
 * Warming caches, such as the Doctrine metadata of the new generation, is
 * not part of it yet.
 */
final readonly class UpdateSmokeTest
{
    /** An operation every installation routes, for anonymous callers too. */
    private const string OPERATION = 'v1/installation.status';

    public function __construct(private Kernel $kernel) {}

    /**
     * The first problem found, or null if the new code is healthy.
     */
    public function problem(): ?string
    {
        $persistence = $this->kernel->persistence();
        if (null === $persistence || !$persistence->isReachable()) {
            return 'The database does not answer.';
        }

        $pending = $this->kernel->migrationRunner()?->pending(MigrationSet::core($this->kernel->configuration()->paths)) ?? [];
        if ($pending instanceof PendingMigrationsFailure) {
            return sprintf('The state of the core migrations cannot be read: %s.', $pending->name);
        }
        if ([] !== $pending) {
            return 'Core migrations have not run: '.implode(', ', $pending);
        }

        $origins = $this->kernel->configuration()->instanceOrigins();
        if ($origins instanceof InstanceOriginsFailure) {
            return sprintf('The instance origins cannot be read: %s.', $origins->name);
        }
        $origin = $origins[0] ?? 'https://kcms.invalid';
        $response = $this->kernel->apiRouter()->handle(new Request(
            'POST',
            '/api/'.self::OPERATION,
            ['host' => (string) parse_url($origin, PHP_URL_HOST), 'origin' => $origin, 'content-type' => 'application/json'],
            '{}',
        ));
        if (200 !== $response->status) {
            return sprintf('The API operation %s answered %d.', self::OPERATION, $response->status);
        }
        $page = new PublicPlaceholderPage()->render();

        return 200 === $page->status ? null : sprintf('The public page answered %d.', $page->status);
    }
}
