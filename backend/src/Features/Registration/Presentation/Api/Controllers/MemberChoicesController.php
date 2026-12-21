<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Registration\Domain\PublicApi\MemberOption;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Presentation\Api\Models\HydrateMemberChoicesRequestFailure;
use Kcms\Features\Registration\Presentation\Api\Models\LinkableMember;
use Kcms\Features\Registration\Presentation\Api\Models\LinkableMemberList;
use Kcms\Features\Registration\Presentation\Api\Models\MemberChoicesRequestHydrator;

/**
 * v1/registration.memberChoices: the members a request's account can be linked to.
 */
final readonly class MemberChoicesController implements OperationHandler
{
    public function __construct(private RegistrationFacade $registration) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MemberChoicesRequestHydrator::hydrate($body);
        if ($input instanceof HydrateMemberChoicesRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        return Response::model(new LinkableMemberList(array_map(
            static fn (MemberOption $member): LinkableMember => new LinkableMember($member->id, $member->name),
            $this->registration->memberChoices(),
        )));
    }
}
