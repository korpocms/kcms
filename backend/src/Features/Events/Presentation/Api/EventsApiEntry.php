<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Presentation\Api\Controllers\CancellationsSetController;
use Kcms\Features\Events\Presentation\Api\Controllers\EventPageController;
use Kcms\Features\Events\Presentation\Api\Controllers\EventsDeleteController;
use Kcms\Features\Events\Presentation\Api\Controllers\EventsDuplicateController;
use Kcms\Features\Events\Presentation\Api\Controllers\EventsGetController;
use Kcms\Features\Events\Presentation\Api\Controllers\EventsListController;
use Kcms\Features\Events\Presentation\Api\Controllers\EventsSaveController;
use Kcms\Features\Events\Presentation\Api\Controllers\FeedGetController;
use Kcms\Features\Events\Presentation\Api\Controllers\FeedRenewController;
use Kcms\Features\Events\Presentation\Api\Controllers\ObligationsDeleteController;
use Kcms\Features\Events\Presentation\Api\Controllers\ObligationsListController;
use Kcms\Features\Events\Presentation\Api\Controllers\ObligationsReorderController;
use Kcms\Features\Events\Presentation\Api\Controllers\ObligationsSaveController;
use Kcms\Features\Events\Presentation\Api\Controllers\OccurrencesController;
use Kcms\Features\Events\Presentation\Api\Controllers\SkipsSetController;

/**
 * The API operations of the Events feature (Presentation/Api/openapi.yaml).
 */
final readonly class EventsApiEntry implements ApiRoutes
{
    public function __construct(private EventsFacade $events) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/events.list', fn (): OperationHandler => new EventsListController($this->events));
        $operations->register('v1/events.get', fn (): OperationHandler => new EventsGetController($this->events));
        $operations->register('v1/events.save', fn (): OperationHandler => new EventsSaveController($this->events));
        $operations->register('v1/events.delete', fn (): OperationHandler => new EventsDeleteController($this->events));
        $operations->register('v1/events.duplicate', fn (): OperationHandler => new EventsDuplicateController($this->events));
        $operations->register('v1/events.skips.set', fn (): OperationHandler => new SkipsSetController($this->events));
        $operations->register('v1/events.cancellations.set', fn (): OperationHandler => new CancellationsSetController($this->events));
        $operations->register('v1/events.occurrences', fn (): OperationHandler => new OccurrencesController($this->events));
        $operations->register('v1/events.page', fn (): OperationHandler => new EventPageController($this->events));
        $operations->register('v1/events.obligations.list', fn (): OperationHandler => new ObligationsListController($this->events));
        $operations->register('v1/events.obligations.save', fn (): OperationHandler => new ObligationsSaveController($this->events));
        $operations->register('v1/events.obligations.reorder', fn (): OperationHandler => new ObligationsReorderController($this->events));
        $operations->register('v1/events.obligations.delete', fn (): OperationHandler => new ObligationsDeleteController($this->events));
        $operations->register('v1/events.feed.get', fn (): OperationHandler => new FeedGetController($this->events));
        $operations->register('v1/events.feed.renew', fn (): OperationHandler => new FeedRenewController($this->events));
    }
}
