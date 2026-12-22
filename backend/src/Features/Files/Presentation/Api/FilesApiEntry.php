<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesDirectoryCreateController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesListController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesUploadController;

/**
 * The API operations of the Files feature (Presentation/Api/openapi.yaml).
 */
final readonly class FilesApiEntry implements ApiRoutes
{
    public function __construct(private FilesFacade $files) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/files.list', fn (): OperationHandler => new FilesListController($this->files));
        $operations->register('v1/files.directory.create', fn (): OperationHandler => new FilesDirectoryCreateController($this->files));
        $operations->register('v1/files.upload', fn (): OperationHandler => new FilesUploadController($this->files), upload: true);
    }
}
