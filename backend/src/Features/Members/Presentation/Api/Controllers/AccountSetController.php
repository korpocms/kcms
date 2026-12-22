<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\LinkAccountDenied;
use Kcms\Features\Members\Domain\PublicApi\LinkAccountFailure;
use Kcms\Features\Members\Domain\PublicApi\LinkAccountRefused;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Api\Models\AccountLinkHydrator;
use Kcms\Features\Members\Presentation\Api\Models\HydrateAccountLinkFailure;

/**
 * v1/members.account.set: links an account to a member or removes the link.
 */
final readonly class AccountSetController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = AccountLinkHydrator::hydrate($body);
        if ($input instanceof HydrateAccountLinkFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $member = $this->members->linkAccount($input->memberId, $input->accountId);
        if ($member instanceof LinkAccountFailure) {
            $problem = match (true) {
                $member instanceof LinkAccountDenied => Problem::permissionDenied($member->principalIsAnonymous),
                $member instanceof LinkAccountRefused => match ($member) {
                    LinkAccountRefused::UnknownMember => MembersModel::unknownMember(),
                    LinkAccountRefused::UnknownAccount => MembersModel::unknownAccount(),
                    LinkAccountRefused::AccountLinked => MembersModel::accountLinked(),
                    LinkAccountRefused::AccountNeedsMember => MembersModel::accountNeedsMember(),
                    LinkAccountRefused::AccountsUnavailable => Problem::internalError(),
                    LinkAccountRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(MembersModel::member($member));
    }
}
