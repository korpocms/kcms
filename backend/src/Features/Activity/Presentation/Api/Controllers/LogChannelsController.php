<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Activity\Domain\PublicApi\ActivityFacade;
use Kcms\Features\Activity\Domain\PublicApi\ChannelsDenied;
use Kcms\Features\Activity\Domain\PublicApi\ChannelsFailure;
use Kcms\Features\Activity\Domain\PublicApi\ChannelsUnavailable;
use Kcms\Features\Activity\Presentation\Api\Models\HydrateLogChannelsRequestFailure;
use Kcms\Features\Activity\Presentation\Api\Models\LogChannels;
use Kcms\Features\Activity\Presentation\Api\Models\LogChannelsRequestHydrator;

/**
 * v1/activity.log.channels: the channels of the technical log, the choices
 * of its channel filter.
 */
final readonly class LogChannelsController implements OperationHandler
{
    public function __construct(private ActivityFacade $activity) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = LogChannelsRequestHydrator::hydrate($body);
        if ($input instanceof HydrateLogChannelsRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $channels = $this->activity->channels();
        if ($channels instanceof ChannelsFailure) {
            $problem = match (true) {
                $channels instanceof ChannelsDenied => Problem::permissionDenied($channels->principalIsAnonymous),
                $channels instanceof ChannelsUnavailable => match ($channels) {
                    ChannelsUnavailable::LogUnreadable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new LogChannels($channels));
    }
}
