<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\PersonalFeedDenied;
use Kcms\Features\Events\Domain\PublicApi\PersonalFeedFailure;
use Kcms\Features\Events\Domain\PublicApi\PersonalFeedRefused;
use Kcms\Features\Events\Presentation\Api\Models\FeedGetRequestHydrator;
use Kcms\Features\Events\Presentation\Api\Models\HydrateFeedGetRequestFailure;

/**
 * v1/events.feed.get: the public and the caller's personal calendar feed.
 */
final readonly class FeedGetController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FeedGetRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFeedGetRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->events->personalFeed();
        if ($result instanceof PersonalFeedFailure) {
            $problem = match (true) {
                $result instanceof PersonalFeedDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof PersonalFeedRefused => match ($result) {
                    PersonalFeedRefused::RandomnessFailed => Problem::internalError(),
                    PersonalFeedRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(EventsModel::feedLinks($request->secureOrigin() ?? '', $result));
    }
}
