<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesActivityListController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesDeleteController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesDeletePreviewController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesDirectoryCreateController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesDirectoryInfoController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesGrantsSetController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesGroupsSearchController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesListController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesMoveController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesMovePreviewController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesRenameController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesSearchController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesSettingsGetController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesSettingsSaveController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesUploadController;
use Kcms\Features\Files\Presentation\Api\Controllers\FilesUsageController;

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
        // An upload takes as long as its file is large (ADR 045).
        $operations->register('v1/files.upload', fn (): OperationHandler => new FilesUploadController($this->files), upload: true, budget: Budget::none());
        $operations->register('v1/files.directory.info', fn (): OperationHandler => new FilesDirectoryInfoController($this->files));
        $operations->register('v1/files.grants.set', fn (): OperationHandler => new FilesGrantsSetController($this->files));
        $operations->register('v1/files.rename', fn (): OperationHandler => new FilesRenameController($this->files));
        $operations->register('v1/files.move.preview', fn (): OperationHandler => new FilesMovePreviewController($this->files));
        $operations->register('v1/files.move', fn (): OperationHandler => new FilesMoveController($this->files));
        $operations->register('v1/files.delete.preview', fn (): OperationHandler => new FilesDeletePreviewController($this->files));
        $operations->register('v1/files.delete', fn (): OperationHandler => new FilesDeleteController($this->files));
        $operations->register('v1/files.activity.list', fn (): OperationHandler => new FilesActivityListController($this->files));
        $operations->register('v1/files.usage', fn (): OperationHandler => new FilesUsageController($this->files));
        $operations->register('v1/files.settings.get', fn (): OperationHandler => new FilesSettingsGetController($this->files));
        $operations->register('v1/files.settings.save', fn (): OperationHandler => new FilesSettingsSaveController($this->files));
        $operations->register('v1/files.search', fn (): OperationHandler => new FilesSearchController($this->files));
        $operations->register('v1/files.groups.search', fn (): OperationHandler => new FilesGroupsSearchController($this->files));
    }
}
