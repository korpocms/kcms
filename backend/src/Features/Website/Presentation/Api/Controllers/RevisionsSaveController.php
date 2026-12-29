<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\RevisionProblem;
use Kcms\Features\Website\Domain\PublicApi\SaveRevisionDenied;
use Kcms\Features\Website\Domain\PublicApi\SaveRevisionFailure;
use Kcms\Features\Website\Domain\PublicApi\SaveRevisionInvalid;
use Kcms\Features\Website\Domain\PublicApi\SaveRevisionRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateWebsiteRevisionInputFailure;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteRevisionInputHydrator;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteSavedRevision;

/**
 * v1/website.revisions.save: saves the next revision of a page, the
 * draft. Invalid values are answered like invalid fields, with their JSON
 * pointers (ADR 032).
 */
final readonly class RevisionsSaveController implements OperationHandler
{
    public function __construct(private WebsiteFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = WebsiteRevisionInputHydrator::hydrate($body);
        if ($input instanceof HydrateWebsiteRevisionInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $saved = $this->pages->saveRevision($input->pageId, $input->baseRevision, $input->title, array_map(WebsiteModel::blockInput(...), $input->blocks), WebsiteModel::seoInput($input->seo));
        if ($saved instanceof SaveRevisionFailure) {
            $problem = match (true) {
                $saved instanceof SaveRevisionDenied => Problem::permissionDenied($saved->principalIsAnonymous),
                $saved instanceof SaveRevisionInvalid => Problem::fromViolations(array_map(
                    static fn (RevisionProblem $problem): RequestViolation => WebsiteModel::violation($problem, $input),
                    $saved->problems,
                )),
                $saved instanceof SaveRevisionRefused => match ($saved) {
                    SaveRevisionRefused::UnknownPage => WebsiteModel::unknownPage(),
                    SaveRevisionRefused::Outdated => WebsiteModel::outdatedRevision(),
                    SaveRevisionRefused::ContentUnreadable, SaveRevisionRefused::RandomnessFailed, SaveRevisionRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new WebsiteSavedRevision($saved));
    }
}
