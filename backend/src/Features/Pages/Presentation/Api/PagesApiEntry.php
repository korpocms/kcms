<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Pages\Domain\PublicApi\PagesFacade;
use Kcms\Features\Pages\Presentation\Api\Controllers\CreateController;
use Kcms\Features\Pages\Presentation\Api\Controllers\DeleteController;
use Kcms\Features\Pages\Presentation\Api\Controllers\GetController;
use Kcms\Features\Pages\Presentation\Api\Controllers\ListController;
use Kcms\Features\Pages\Presentation\Api\Controllers\RevisionsPublishController;
use Kcms\Features\Pages\Presentation\Api\Controllers\RevisionsSaveController;
use Kcms\Features\Pages\Presentation\Api\Controllers\RevisionsUnpublishController;

/**
 * The API operations of the Pages feature (Presentation/Api/openapi.yaml).
 */
final readonly class PagesApiEntry implements ApiRoutes
{
    public function __construct(private PagesFacade $pages) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/pages.list', fn (): OperationHandler => new ListController($this->pages));
        $operations->register('v1/pages.get', fn (): OperationHandler => new GetController($this->pages));
        $operations->register('v1/pages.create', fn (): OperationHandler => new CreateController($this->pages));
        $operations->register('v1/pages.delete', fn (): OperationHandler => new DeleteController($this->pages));
        $operations->register('v1/pages.revisions.save', fn (): OperationHandler => new RevisionsSaveController($this->pages));
        $operations->register('v1/pages.revisions.publish', fn (): OperationHandler => new RevisionsPublishController($this->pages));
        $operations->register('v1/pages.revisions.unpublish', fn (): OperationHandler => new RevisionsUnpublishController($this->pages));
    }
}
