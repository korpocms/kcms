<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Pages\Domain\PublicApi\PagesFacade;
use Kcms\Features\Pages\Domain\PublicApi\PublishDenied;
use Kcms\Features\Pages\Domain\PublicApi\PublishFailure;
use Kcms\Features\Pages\Domain\PublicApi\PublishRefused;
use Kcms\Features\Pages\Presentation\Api\Models\HydratePagesRevisionReferenceFailure;
use Kcms\Features\Pages\Presentation\Api\Models\PagesPublication;
use Kcms\Features\Pages\Presentation\Api\Models\PagesRevisionReferenceHydrator;

/**
 * v1/pages.revisions.publish: shows visitors a revision of a page.
 */
final readonly class RevisionsPublishController implements OperationHandler
{
    public function __construct(private PagesFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PagesRevisionReferenceHydrator::hydrate($body);
        if ($input instanceof HydratePagesRevisionReferenceFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $failure = $this->pages->publish($input->pageId, $input->revision);
        if ($failure instanceof PublishFailure) {
            $problem = match (true) {
                $failure instanceof PublishDenied => Problem::permissionDenied($failure->principalIsAnonymous),
                $failure instanceof PublishRefused => match ($failure) {
                    PublishRefused::UnknownRevision => PagesModel::unknownRevision(),
                    PublishRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new PagesPublication($input->revision));
    }
}
