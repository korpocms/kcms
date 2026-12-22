<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\RenewPersonalFeedDenied;
use Kcms\Features\Events\Domain\PublicApi\RenewPersonalFeedFailure;
use Kcms\Features\Events\Domain\PublicApi\RenewPersonalFeedRefused;
use Kcms\Features\Events\Presentation\Api\Models\FeedRenewRequestHydrator;
use Kcms\Features\Events\Presentation\Api\Models\HydrateFeedRenewRequestFailure;

/**
 * v1/events.feed.renew: replaces the caller's personal calendar feed.
 */
final readonly class FeedRenewController implements OperationHandler
{
    public function __construct(private EventsFacade $events) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FeedRenewRequestHydrator::hydrate($body);
        if ($input instanceof HydrateFeedRenewRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->events->renewPersonalFeed();
        if ($result instanceof RenewPersonalFeedFailure) {
            $problem = match (true) {
                $result instanceof RenewPersonalFeedDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof RenewPersonalFeedRefused => match ($result) {
                    RenewPersonalFeedRefused::RandomnessFailed => Problem::internalError(),
                    RenewPersonalFeedRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(EventsModel::feedLinks($request->secureOrigin() ?? '', $result));
    }
}
