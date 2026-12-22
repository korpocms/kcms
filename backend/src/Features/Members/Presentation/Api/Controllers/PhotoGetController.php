<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\PhotoDenied;
use Kcms\Features\Members\Domain\PublicApi\PhotoFailure;
use Kcms\Features\Members\Domain\PublicApi\PhotoRefused;
use Kcms\Features\Members\Presentation\Api\Models\HydrateMemberReferenceFailure;
use Kcms\Features\Members\Presentation\Api\Models\MemberReferenceHydrator;
use Kcms\Features\Members\Presentation\Api\Models\MembersErrorCode;
use Kcms\Features\Members\Presentation\Api\Models\Photo;

/**
 * v1/members.photo.get: the photo of a member.
 */
final readonly class PhotoGetController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MemberReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateMemberReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $photo = $this->members->photo($input->id);
        if ($photo instanceof PhotoFailure) {
            $problem = match (true) {
                $photo instanceof PhotoDenied => Problem::permissionDenied($photo->principalIsAnonymous),
                $photo instanceof PhotoRefused => match ($photo) {
                    PhotoRefused::UnknownMember => MembersModel::unknownMember(),
                    PhotoRefused::NoPhoto => Problem::businessError(MembersErrorCode::NoPhoto->value, 'The member has no photo.'),
                    PhotoRefused::Unavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new Photo($photo->mediaType, $photo->base64));
    }
}
