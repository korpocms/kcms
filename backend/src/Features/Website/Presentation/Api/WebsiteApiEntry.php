<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Controllers\MediaDeleteController;
use Kcms\Features\Website\Presentation\Api\Controllers\MediaListController;
use Kcms\Features\Website\Presentation\Api\Controllers\MediaUploadController;
use Kcms\Features\Website\Presentation\Api\Controllers\NavigationGetController;
use Kcms\Features\Website\Presentation\Api\Controllers\NavigationSaveController;
use Kcms\Features\Website\Presentation\Api\Controllers\PagesChangeSlugController;
use Kcms\Features\Website\Presentation\Api\Controllers\PagesCreateController;
use Kcms\Features\Website\Presentation\Api\Controllers\PagesDeleteController;
use Kcms\Features\Website\Presentation\Api\Controllers\PagesGetController;
use Kcms\Features\Website\Presentation\Api\Controllers\PagesListController;
use Kcms\Features\Website\Presentation\Api\Controllers\RevisionsPublishController;
use Kcms\Features\Website\Presentation\Api\Controllers\RevisionsSaveController;
use Kcms\Features\Website\Presentation\Api\Controllers\RevisionsUnpublishController;
use Kcms\Features\Website\Presentation\Api\Controllers\SettingsGetController;
use Kcms\Features\Website\Presentation\Api\Controllers\SettingsSaveController;

/**
 * The API operations of the Website feature (Presentation/Api/openapi.yaml).
 */
final readonly class WebsiteApiEntry implements ApiRoutes
{
    public function __construct(private WebsiteFacade $pages) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/website.pages.list', fn (): OperationHandler => new PagesListController($this->pages));
        $operations->register('v1/website.pages.get', fn (): OperationHandler => new PagesGetController($this->pages));
        $operations->register('v1/website.pages.create', fn (): OperationHandler => new PagesCreateController($this->pages));
        $operations->register('v1/website.pages.delete', fn (): OperationHandler => new PagesDeleteController($this->pages));
        $operations->register('v1/website.pages.changeSlug', fn (): OperationHandler => new PagesChangeSlugController($this->pages));
        $operations->register('v1/website.revisions.save', fn (): OperationHandler => new RevisionsSaveController($this->pages));
        $operations->register('v1/website.revisions.publish', fn (): OperationHandler => new RevisionsPublishController($this->pages));
        $operations->register('v1/website.revisions.unpublish', fn (): OperationHandler => new RevisionsUnpublishController($this->pages));
        $operations->register('v1/website.media.list', fn (): OperationHandler => new MediaListController($this->pages));
        $operations->register('v1/website.media.upload', fn (): OperationHandler => new MediaUploadController($this->pages), upload: true);
        $operations->register('v1/website.media.delete', fn (): OperationHandler => new MediaDeleteController($this->pages));
        $operations->register('v1/website.navigation.get', fn (): OperationHandler => new NavigationGetController($this->pages));
        $operations->register('v1/website.navigation.save', fn (): OperationHandler => new NavigationSaveController($this->pages));
        $operations->register('v1/website.settings.get', fn (): OperationHandler => new SettingsGetController($this->pages));
        $operations->register('v1/website.settings.save', fn (): OperationHandler => new SettingsSaveController($this->pages));
    }
}
