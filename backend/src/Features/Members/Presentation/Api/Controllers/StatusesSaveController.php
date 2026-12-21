<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
use Kcms\Features\Members\Presentation\Api\Models\HydrateStatusInputFailure;
use Kcms\Features\Members\Presentation\Api\Models\StatusInputHydrator;

/**
 * v1/members.statuses.save: creates or changes a status.
 */
final readonly class StatusesSaveController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = StatusInputHydrator::hydrate($body);
        if ($input instanceof HydrateStatusInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        try {
            return Response::model(MembersModel::status($this->members->saveStatus($input->id, $input->displayName, $input->isMember)));
        } catch (MembersFailed $failed) {
            // Transitional (ADR 037): Members is migrated in a later slice.
            return MembersModel::problem($failed)->toResponse();
        }
    }
}
