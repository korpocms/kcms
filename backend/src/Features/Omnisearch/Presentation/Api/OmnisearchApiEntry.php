<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Features\Omnisearch\Domain\PublicApi\OmnisearchFacade;
use Kcms\Features\Omnisearch\Presentation\Api\Controllers\OmnisearchQueryController;

/**
 * The API operations of the Omnisearch feature
 * (Presentation/Api/openapi.yaml).
 */
final readonly class OmnisearchApiEntry implements ApiRoutes
{
    public function __construct(private OmnisearchFacade $omnisearch) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        // One request per debounced keystroke, so it answers fast (ADR 045).
        $operations->register('v1/omnisearch.query', fn (): OperationHandler => new OmnisearchQueryController($this->omnisearch), budget: Budget::of(300));
    }
}
