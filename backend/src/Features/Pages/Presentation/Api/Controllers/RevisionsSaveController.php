<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Pages\Domain\PublicApi\PagesFacade;
use Kcms\Features\Pages\Domain\PublicApi\RevisionProblem;
use Kcms\Features\Pages\Domain\PublicApi\SaveRevisionDenied;
use Kcms\Features\Pages\Domain\PublicApi\SaveRevisionFailure;
use Kcms\Features\Pages\Domain\PublicApi\SaveRevisionInvalid;
use Kcms\Features\Pages\Domain\PublicApi\SaveRevisionRefused;
use Kcms\Features\Pages\Presentation\Api\Models\HydratePagesRevisionInputFailure;
use Kcms\Features\Pages\Presentation\Api\Models\PagesRevisionInputHydrator;
use Kcms\Features\Pages\Presentation\Api\Models\PagesSavedRevision;

/**
 * v1/pages.revisions.save: saves the next revision of a page, the
 * draft. Invalid values are answered like invalid fields, with their JSON
 * pointers (ADR 032).
 */
final readonly class RevisionsSaveController implements OperationHandler
{
    public function __construct(private PagesFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PagesRevisionInputHydrator::hydrate($body);
        if ($input instanceof HydratePagesRevisionInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $saved = $this->pages->saveRevision($input->pageId, $input->baseRevision, $input->title, array_map(PagesModel::blockInput(...), $input->blocks));
        if ($saved instanceof SaveRevisionFailure) {
            $problem = match (true) {
                $saved instanceof SaveRevisionDenied => Problem::permissionDenied($saved->principalIsAnonymous),
                $saved instanceof SaveRevisionInvalid => Problem::fromViolations(array_map(
                    static fn (RevisionProblem $problem): RequestViolation => PagesModel::violation($problem, $input),
                    $saved->problems,
                )),
                $saved instanceof SaveRevisionRefused => match ($saved) {
                    SaveRevisionRefused::UnknownPage => PagesModel::unknownPage(),
                    SaveRevisionRefused::Outdated => PagesModel::outdatedRevision(),
                    SaveRevisionRefused::ContentUnreadable, SaveRevisionRefused::RandomnessFailed, SaveRevisionRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new PagesSavedRevision($saved));
    }
}
