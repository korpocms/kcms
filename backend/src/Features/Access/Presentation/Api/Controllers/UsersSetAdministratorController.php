<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\SetAdministratorDenied;
use Kcms\Features\Access\Domain\PublicApi\SetAdministratorRefused;
use Kcms\Features\Access\Presentation\Api\Models\AdministratorChangeHydrator;
use Kcms\Features\Access\Presentation\Api\Models\HydrateAdministratorChangeFailure;

/**
 * v1/access.users.setAdministrator: grants or revokes administration.
 */
final readonly class UsersSetAdministratorController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $change = AdministratorChangeHydrator::hydrate($body);
        if ($change instanceof HydrateAdministratorChangeFailure) {
            return Problem::fromViolations($change->violations)->toResponse();
        }

        $refused = $this->access->setAdministrator($change->id, $change->administrator);
        if (null !== $refused) {
            $problem = match (true) {
                $refused instanceof SetAdministratorDenied => Problem::permissionDenied($refused->principalIsAnonymous),
                $refused instanceof SetAdministratorRefused => match ($refused) {
                    SetAdministratorRefused::UnknownUser => UsersModel::unknownUser(),
                    SetAdministratorRefused::LastAdministrator => UsersModel::lastAdministrator(),
                    SetAdministratorRefused::OwnAccount => UsersModel::ownAccount(),
                    SetAdministratorRefused::NoMember => UsersModel::noMember(),
                    SetAdministratorRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return UsersModel::list($this->access);
    }
}
