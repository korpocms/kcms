<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccountChangeRejected;
use Kcms\Features\Access\Presentation\Api\Models\AdministratorChangeHydrator;

/**
 * v1/access.users.setAdministrator: grants or revokes administration.
 */
final readonly class UsersSetAdministratorController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $change = AdministratorChangeHydrator::hydrate($request->jsonObject());

        try {
            $this->access->setAdministrator($change->id, $change->administrator);
        } catch (AccountChangeRejected $rejected) {
            throw UsersModel::problem($rejected);
        }

        return Response::model(UsersModel::list($this->access));
    }
}
