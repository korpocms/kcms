<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Activity\Domain\PublicApi\ActivityFacade;
use Kcms\Features\Activity\Presentation\Api\Controllers\LogListController;

/**
 * The API operations of the Activity feature (Presentation/Api/openapi.yaml).
 */
final readonly class ActivityApiEntry implements ApiRoutes
{
    public function __construct(private ActivityFacade $activity) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/activity.log.list', fn (): OperationHandler => new LogListController($this->activity));
    }
}
