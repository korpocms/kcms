<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\ConfirmAddressDenied;
use Kcms\Features\Members\Domain\PublicApi\ConfirmAddressRefused;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Api\Models\AddressReferenceHydrator;
use Kcms\Features\Members\Presentation\Api\Models\HydrateAddressReferenceFailure;
use Kcms\Features\Members\Presentation\Api\Models\MembersDone;

/**
 * v1/members.address.confirm: confirms that an address of a member is
 * still right.
 */
final readonly class AddressConfirmController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = AddressReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateAddressReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $refused = $this->members->confirmAddress($input->id, $input->index);
        if (null !== $refused) {
            $problem = match (true) {
                $refused instanceof ConfirmAddressDenied => Problem::permissionDenied($refused->principalIsAnonymous),
                $refused instanceof ConfirmAddressRefused => match ($refused) {
                    ConfirmAddressRefused::UnknownMember => MembersModel::unknownMember(),
                    ConfirmAddressRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new MembersDone());
    }
}
