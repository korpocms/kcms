<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieFacade;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ChoicesDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ChoicesFailure;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ChoicesUnavailable;
use Kcms\Features\Bierfamilie\Domain\PublicApi\LeibburschChoice;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\ChoicesListRequestHydrator;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\HydrateChoicesListRequestFailure;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\LeibburschChoiceList;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\LeibburschChoiceListMembersItem;

/**
 * v1/bierfamilie.choices.list: the members to choose as Leibbursch.
 */
final readonly class ChoicesListController implements OperationHandler
{
    public function __construct(private BierfamilieFacade $bierfamilie) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ChoicesListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateChoicesListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $choices = $this->bierfamilie->choices();
        if ($choices instanceof ChoicesFailure) {
            $problem = match (true) {
                $choices instanceof ChoicesDenied => Problem::permissionDenied($choices->principalIsAnonymous),
                $choices instanceof ChoicesUnavailable => match ($choices) {
                    ChoicesUnavailable::MembersUnavailable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new LeibburschChoiceList(array_map(
            static fn (LeibburschChoice $choice): LeibburschChoiceListMembersItem => new LeibburschChoiceListMembersItem($choice->memberId, $choice->name),
            $choices,
        )));
    }
}
