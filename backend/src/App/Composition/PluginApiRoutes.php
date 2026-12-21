<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\App\Plugins\PluginOperation;
use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;

/**
 * Mounts the API operations of the registered plugins below
 * /api/plugins/<plugin-id>/ (ADR 011, ADR 032). They pass through the same
 * pipeline as feature operations: Origin check, principal, permission
 * check, problem details for errors.
 */
final readonly class PluginApiRoutes implements ApiRoutes
{
    /**
     * @param list<PluginOperation> $operations
     */
    public function __construct(private array $operations) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        foreach ($this->operations as $operation) {
            $operations->register($operation->operationId, static fn (): OperationHandler => new PluginOperationEndpoint($operation));
        }
    }
}
