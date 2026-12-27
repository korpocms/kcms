<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieFacade;
use Kcms\Features\Bierfamilie\Presentation\Api\Controllers\ChoicesListController;
use Kcms\Features\Bierfamilie\Presentation\Api\Controllers\LeibburschSetController;
use Kcms\Features\Bierfamilie\Presentation\Api\Controllers\LinksListController;
use Kcms\Features\Bierfamilie\Presentation\Api\Controllers\ProfileGetController;
use Kcms\Features\Bierfamilie\Presentation\Api\Controllers\TasksListController;

/**
 * The API operations of the Bierfamilie feature
 * (Presentation/Api/openapi.yaml).
 */
final readonly class BierfamilieApiEntry implements ApiRoutes
{
    public function __construct(private BierfamilieFacade $bierfamilie) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/bierfamilie.profile.get', fn (): OperationHandler => new ProfileGetController($this->bierfamilie));
        $operations->register('v1/bierfamilie.leibbursch.set', fn (): OperationHandler => new LeibburschSetController($this->bierfamilie));
        $operations->register('v1/bierfamilie.choices.list', fn (): OperationHandler => new ChoicesListController($this->bierfamilie));
        $operations->register('v1/bierfamilie.links.list', fn (): OperationHandler => new LinksListController($this->bierfamilie));
        $operations->register('v1/bierfamilie.tasks.list', fn (): OperationHandler => new TasksListController($this->bierfamilie));
    }
}
