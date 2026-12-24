<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Features\Photos\Domain\PublicApi\PhotosFacade;
use Kcms\Features\Photos\Presentation\Api\Controllers\AlbumGetController;
use Kcms\Features\Photos\Presentation\Api\Controllers\AlbumsListController;
use Kcms\Features\Photos\Presentation\Api\Controllers\DeleteController;
use Kcms\Features\Photos\Presentation\Api\Controllers\EventChoicesListController;
use Kcms\Features\Photos\Presentation\Api\Controllers\UploadController;
use Kcms\Features\Photos\Presentation\Api\Controllers\VisibilitySetController;

/**
 * The API operations of the Photos feature (Presentation/Api/openapi.yaml).
 */
final readonly class PhotosApiEntry implements ApiRoutes
{
    public function __construct(private PhotosFacade $photos) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/photos.albums.list', fn (): OperationHandler => new AlbumsListController($this->photos));
        $operations->register('v1/photos.album.get', fn (): OperationHandler => new AlbumGetController($this->photos));
        $operations->register('v1/photos.eventChoices.list', fn (): OperationHandler => new EventChoicesListController($this->photos));
        // Resizing a photo takes as long as the image is large (ADR 045).
        $operations->register('v1/photos.upload', fn (): OperationHandler => new UploadController($this->photos), upload: true, budget: Budget::none());
        $operations->register('v1/photos.visibility.set', fn (): OperationHandler => new VisibilitySetController($this->photos));
        $operations->register('v1/photos.delete', fn (): OperationHandler => new DeleteController($this->photos));
    }
}
