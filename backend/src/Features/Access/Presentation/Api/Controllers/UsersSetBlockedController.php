<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\SetBlockedDenied;
use Kcms\Features\Access\Domain\PublicApi\SetBlockedRefused;
use Kcms\Features\Access\Presentation\Api\Models\BlockChangeHydrator;
use Kcms\Features\Access\Presentation\Api\Models\HydrateBlockChangeFailure;

/**
 * v1/access.users.setBlocked: blocks or unblocks an account.
 */
final readonly class UsersSetBlockedController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $change = BlockChangeHydrator::hydrate($body);
        if ($change instanceof HydrateBlockChangeFailure) {
            return Problem::fromViolations($change->violations)->toResponse();
        }

        $refused = $this->access->setBlocked($change->id, $change->blocked);
        if (null !== $refused) {
            $problem = match (true) {
                $refused instanceof SetBlockedDenied => Problem::permissionDenied($refused->principalIsAnonymous),
                $refused instanceof SetBlockedRefused => match ($refused) {
                    SetBlockedRefused::UnknownUser => UsersModel::unknownUser(),
                    SetBlockedRefused::LastAdministrator => UsersModel::lastAdministrator(),
                    SetBlockedRefused::OwnAccount => UsersModel::ownAccount(),
                    SetBlockedRefused::NoMember => UsersModel::noMember(),
                    SetBlockedRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return UsersModel::list($this->access);
    }
}
