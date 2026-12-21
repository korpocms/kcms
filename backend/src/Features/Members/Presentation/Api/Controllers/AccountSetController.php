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

        try {
            return Response::model(MembersModel::member($this->members->linkAccount($input->memberId, $input->accountId)));
        } catch (MembersFailed $failed) {
            // Transitional (ADR 037): Members is migrated in a later slice.
            return MembersModel::problem($failed)->toResponse();
        }
    }
}
