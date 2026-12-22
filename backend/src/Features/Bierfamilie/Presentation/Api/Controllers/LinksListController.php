<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieFacade;
use Kcms\Features\Bierfamilie\Domain\PublicApi\LinksBetweenDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\LinksBetweenFailure;
use Kcms\Features\Bierfamilie\Domain\PublicApi\LinksBetweenUnavailable;
use Kcms\Features\Bierfamilie\Domain\PublicApi\LinkView;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\HydrateLinkRangeFailure;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\LinkList;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\LinkListLinksItem;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\LinkRangeHydrator;

/**
 * v1/bierfamilie.links.list: the Leibbursch links that began in a range.
 */
final readonly class LinksListController implements OperationHandler
{
    public function __construct(private BierfamilieFacade $bierfamilie) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = LinkRangeHydrator::hydrate($body);
        if ($input instanceof HydrateLinkRangeFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $links = $this->bierfamilie->linksBetween($input->from, $input->to);
        if ($links instanceof LinksBetweenFailure) {
            $problem = match (true) {
                $links instanceof LinksBetweenDenied => Problem::permissionDenied($links->principalIsAnonymous),
                $links instanceof LinksBetweenUnavailable => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(new LinkList(array_map(
            static fn (LinkView $link): LinkListLinksItem => new LinkListLinksItem($link->leibfuxId, $link->leibfuxName, $link->leibburschId, $link->leibburschName, $link->since),
            $links,
        )));
    }
}
