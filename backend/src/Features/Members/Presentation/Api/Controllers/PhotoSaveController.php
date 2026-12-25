<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\SavePhotoDenied;
use Kcms\Features\Members\Domain\PublicApi\SavePhotoRefused;
use Kcms\Features\Members\Presentation\Api\Models\HydratePhotoInputFailure;
use Kcms\Features\Members\Presentation\Api\Models\MembersDone;
use Kcms\Features\Members\Presentation\Api\Models\MembersErrorCode;
use Kcms\Features\Members\Presentation\Api\Models\PhotoInputHydrator;

/**
 * v1/members.photo.save: replaces the photo of a member.
 */
final readonly class PhotoSaveController implements OperationHandler
{
    public function __construct(private MembersFacade $members) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PhotoInputHydrator::hydrate($body);
        if ($input instanceof HydratePhotoInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $refused = $this->members->savePhoto($input->memberId, $input->data, $input->square);
        if (null !== $refused) {
            $problem = match (true) {
                $refused instanceof SavePhotoDenied => Problem::permissionDenied($refused->principalIsAnonymous),
                $refused instanceof SavePhotoRefused => match ($refused) {
                    SavePhotoRefused::UnknownMember => MembersModel::unknownMember(),
                    SavePhotoRefused::UnsupportedImage => Problem::businessError(MembersErrorCode::UnsupportedImage->value, 'The data is no JPEG, PNG, or WebP image.'),
                    SavePhotoRefused::TooLarge => Problem::businessError(MembersErrorCode::PhotoTooLarge->value, 'The image is too large.'),
                    SavePhotoRefused::Unavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new MembersDone());
    }
}
