<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Pages\Domain\PublicApi\ListDenied;
use Kcms\Features\Pages\Domain\PublicApi\ListFailure;
use Kcms\Features\Pages\Domain\PublicApi\ListRefused;
use Kcms\Features\Pages\Domain\PublicApi\PagesFacade;
use Kcms\Features\Pages\Presentation\Api\Models\HydrateListRequestFailure;
use Kcms\Features\Pages\Presentation\Api\Models\ListRequestHydrator;
use Kcms\Features\Pages\Presentation\Api\Models\PagesList;

/**
 * v1/pages.list: every page with the state of its latest revision.
 */
final readonly class ListController implements OperationHandler
{
    public function __construct(private PagesFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = ListRequestHydrator::hydrate($body);
        if ($input instanceof HydrateListRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $pages = $this->pages->list();
        if ($pages instanceof ListFailure) {
            $problem = match (true) {
                $pages instanceof ListDenied => Problem::permissionDenied($pages->principalIsAnonymous),
                $pages instanceof ListRefused => match ($pages) {
                    ListRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new PagesList(array_map(PagesModel::entry(...), $pages)));
    }
}
