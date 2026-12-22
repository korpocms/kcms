<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Registration\Domain\PublicApi\InvitationMailFailure;
use Kcms\Features\Registration\Domain\PublicApi\MemberChoicesDenied;
use Kcms\Features\Registration\Domain\PublicApi\MemberChoicesFailure;
use Kcms\Features\Registration\Domain\PublicApi\MemberChoicesUnavailable;
use Kcms\Features\Registration\Domain\PublicApi\MemberOption;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Presentation\Api\Models\HydrateMemberChoicesRequestFailure;
use Kcms\Features\Registration\Presentation\Api\Models\InvitationMail;
use Kcms\Features\Registration\Presentation\Api\Models\LinkableMember;
use Kcms\Features\Registration\Presentation\Api\Models\LinkableMemberList;
use Kcms\Features\Registration\Presentation\Api\Models\MemberChoicesRequestHydrator;

/**
 * v1/registration.memberChoices: the members a request's account can be
 * linked to, and whether accepting a request mails the invitation.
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

        $members = $this->registration->memberChoices();
        if ($members instanceof MemberChoicesFailure) {
            $problem = match (true) {
                $members instanceof MemberChoicesDenied => Problem::permissionDenied($members->principalIsAnonymous),
                $members instanceof MemberChoicesUnavailable => match ($members) {
                    MemberChoicesUnavailable::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        $mail = $this->registration->invitationMail();
        if ($mail instanceof InvitationMailFailure) {
            return Problem::permissionDenied($mail->principalIsAnonymous)->toResponse();
        }

        return Response::model(new LinkableMemberList(
            array_map(
                static fn (MemberOption $member): LinkableMember => new LinkableMember($member->id, $member->name),
                $members,
            ),
            new InvitationMail(null === $mail->problem, null === $mail->problem ? null : RequestsModel::invitationProblem($mail->problem)),
        ));
    }
}
