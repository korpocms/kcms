<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Presentation\Api;

use Kcms\Core\Http\PublicApi\ApiRoutes;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsFacade;
use Kcms\Features\Affiliations\Presentation\Api\Controllers\ChoicesController;
use Kcms\Features\Affiliations\Presentation\Api\Controllers\OrganizationMembersController;
use Kcms\Features\Affiliations\Presentation\Api\Controllers\ProfileGetController;
use Kcms\Features\Affiliations\Presentation\Api\Controllers\RemoveController;
use Kcms\Features\Affiliations\Presentation\Api\Controllers\SaveController;

/**
 * The API operations of the Affiliations feature
 * (Presentation/Api/openapi.yaml).
 */
final readonly class AffiliationsApiEntry implements ApiRoutes
{
    public function __construct(private AffiliationsFacade $affiliations) {}

    public function registerRoutes(OperationRegistry $operations): void
    {
        $operations->register('v1/affiliations.profile.get', fn (): OperationHandler => new ProfileGetController($this->affiliations));
        $operations->register('v1/affiliations.save', fn (): OperationHandler => new SaveController($this->affiliations));
        $operations->register('v1/affiliations.remove', fn (): OperationHandler => new RemoveController($this->affiliations));
        $operations->register('v1/affiliations.choices', fn (): OperationHandler => new ChoicesController($this->affiliations));
        $operations->register('v1/affiliations.organization.members', fn (): OperationHandler => new OrganizationMembersController($this->affiliations));
    }
}
