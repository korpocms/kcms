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
use Kcms\Features\Members\Presentation\Api\Models\HydrateMemberFieldsInputFailure;
use Kcms\Features\Members\Presentation\Api\Models\MemberFieldsInputHydrator;
use Kcms\Features\Members\Presentation\Api\Models\MemberFieldsInputValuesItem;

/**
 * v1/members.fields.save: saves the fields of one group.
 */
final readonly class FieldsSaveController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MemberFieldsInputHydrator::hydrate($body);
        if ($input instanceof HydrateMemberFieldsInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $values = [];
        foreach ($input->values as $value) {
            // @var MemberFieldsInputValuesItem $value
            $values[$value->key] = $value->value;
        }

        try {
            return Response::model(MembersModel::fieldGroup($this->members->saveMemberFields($input->memberId, $input->groupKey, $values)));
        } catch (MembersFailed $failed) {
            // Transitional (ADR 037): Members is migrated in a later slice.
            return MembersModel::problem($failed)->toResponse();
        }
    }
}
