<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccountChangeRejected;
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

        try {
            $this->access->setBlocked($change->id, $change->blocked);
        } catch (AccountChangeRejected $rejected) {
            // Transitional (ADR 037): Access is migrated in a later slice.
            return UsersModel::problem($rejected)->toResponse();
        }

        return Response::model(UsersModel::list($this->access));
    }
}
