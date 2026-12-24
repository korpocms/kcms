<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Photos\Domain\PublicApi\EventChoicesDenied;
use Kcms\Features\Photos\Domain\PublicApi\EventChoicesFailure;
use Kcms\Features\Photos\Domain\PublicApi\EventChoicesRefused;
use Kcms\Features\Photos\Domain\PublicApi\PhotosFacade;
use Kcms\Features\Photos\Presentation\Api\Models\EventChoicesListRequestHydrator;
use Kcms\Features\Photos\Presentation\Api\Models\HydrateEventChoicesListRequestFailure;
use Kcms\Features\Photos\Presentation\Api\Models\PhotosEventList;

/**
 * v1/photos.eventChoices.list: the events to upload photos into.
 */
final readonly class EventChoicesListController implements OperationHandler
{
    public function __construct(private PhotosFacade $photos) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = EventChoicesListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateEventChoicesListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $choices = $this->photos->eventChoices();
        if ($choices instanceof EventChoicesFailure) {
            $problem = match (true) {
                $choices instanceof EventChoicesDenied => Problem::permissionDenied($choices->principalIsAnonymous),
                $choices instanceof EventChoicesRefused => match ($choices) {
                    EventChoicesRefused::DatabaseFailed, EventChoicesRefused::EventsUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new PhotosEventList(array_map(PhotosModel::choice(...), $choices)));
    }
}
