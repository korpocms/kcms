<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\DistributionLists\Presentation\Api\Controllers\EntryAddController;
use Kcms\Features\DistributionLists\Presentation\Api\Controllers\EntryRemoveController;
use Kcms\Features\DistributionLists\Presentation\Api\Controllers\ListDeleteController;
use Kcms\Features\DistributionLists\Presentation\Api\Controllers\ListGetController;
use Kcms\Features\DistributionLists\Presentation\Api\Controllers\ListSaveController;
use Kcms\Features\DistributionLists\Presentation\Api\Controllers\ListsListController;
use Kcms\Features\DistributionLists\Presentation\Api\Controllers\ProfileGetController;
use Kcms\Features\DistributionLists\Presentation\Api\Controllers\ProfileSaveController;

/**
 * The API operations of the DistributionLists feature
 * (Presentation/Api/openapi.yaml).
 */
final readonly class DistributionListsApiEntry implements ApiRoutes
{
    public function __construct(private DistributionListsFacade $lists) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/distributionLists.list', fn (): OperationHandler => new ListsListController($this->lists));
        $operations->register('v1/distributionLists.get', fn (): OperationHandler => new ListGetController($this->lists));
        $operations->register('v1/distributionLists.save', fn (): OperationHandler => new ListSaveController($this->lists));
        $operations->register('v1/distributionLists.delete', fn (): OperationHandler => new ListDeleteController($this->lists));
        $operations->register('v1/distributionLists.entries.add', fn (): OperationHandler => new EntryAddController($this->lists));
        $operations->register('v1/distributionLists.entries.remove', fn (): OperationHandler => new EntryRemoveController($this->lists));
        $operations->register('v1/distributionLists.profile.get', fn (): OperationHandler => new ProfileGetController($this->lists));
        $operations->register('v1/distributionLists.profile.save', fn (): OperationHandler => new ProfileSaveController($this->lists));
    }
}
