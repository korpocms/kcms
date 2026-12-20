<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;

/**
 * Answers GET /api/health: whether the database is configured and
 * answers. It reveals nothing else about the installation.
 */
final readonly class HealthCheck implements OperationHandler
{
    public function __construct(private ?Persistence $persistence) {}

    public function handle(Request $request): Response
    {
        if (null === $this->persistence) {
            return Response::json(['status' => 'unavailable', 'database' => 'not-configured'], 503);
        }

        return $this->persistence->isReachable()
            ? Response::json(['status' => 'ok', 'database' => 'connected'])
            : Response::json(['status' => 'unavailable', 'database' => 'disconnected'], 503);
    }
}
