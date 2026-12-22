<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\SaveDatesDenied;
use Kcms\Features\Members\Domain\PublicApi\SaveDatesFailure;
use Kcms\Features\Members\Domain\PublicApi\SaveDatesRefused;
use Kcms\Features\Members\Presentation\Api\Models\HydrateMemberDatesFailure;
use Kcms\Features\Members\Presentation\Api\Models\MemberDatesHydrator;

/**
 * v1/members.dates.save: sets the days a member left and died.
 */
final readonly class DatesSaveController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MemberDatesHydrator::hydrate($body);
        if ($input instanceof HydrateMemberDatesFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $member = $this->members->saveDates($input->memberId, $input->leftAt, $input->diedAt);
        if ($member instanceof SaveDatesFailure) {
            $problem = match (true) {
                $member instanceof SaveDatesDenied => Problem::permissionDenied($member->principalIsAnonymous),
                $member instanceof SaveDatesRefused => match ($member) {
                    SaveDatesRefused::UnknownMember => MembersModel::unknownMember(),
                    SaveDatesRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(MembersModel::member($member));
    }
}
