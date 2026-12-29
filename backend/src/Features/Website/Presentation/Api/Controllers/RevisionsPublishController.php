<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\PublishDenied;
use Kcms\Features\Website\Domain\PublicApi\PublishFailure;
use Kcms\Features\Website\Domain\PublicApi\PublishRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateWebsiteRevisionReferenceFailure;
use Kcms\Features\Website\Presentation\Api\Models\WebsitePublication;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteRevisionReferenceHydrator;

/**
 * v1/website.revisions.publish: shows visitors a revision of a page.
 */
final readonly class RevisionsPublishController implements OperationHandler
{
    public function __construct(private WebsiteFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = WebsiteRevisionReferenceHydrator::hydrate($body);
        if ($input instanceof HydrateWebsiteRevisionReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $failure = $this->pages->publish($input->pageId, $input->revision);
        if ($failure instanceof PublishFailure) {
            $problem = match (true) {
                $failure instanceof PublishDenied => Problem::permissionDenied($failure->principalIsAnonymous),
                $failure instanceof PublishRefused => match ($failure) {
                    PublishRefused::UnknownRevision => WebsiteModel::unknownRevision(),
                    PublishRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new WebsitePublication($input->revision));
    }
}
