<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\CreateDenied;
use Kcms\Features\Website\Domain\PublicApi\CreateFailure;
use Kcms\Features\Website\Domain\PublicApi\CreateRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateWebsitePageInputFailure;
use Kcms\Features\Website\Presentation\Api\Models\WebsitePageInputHydrator;
use Kcms\Features\Website\Presentation\Api\Models\WebsitePageReference;

/**
 * v1/website.pages.create: adds an empty page.
 */
final readonly class PagesCreateController implements OperationHandler
{
    public function __construct(private WebsiteFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = WebsitePageInputHydrator::hydrate($body);
        if ($input instanceof HydrateWebsitePageInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $created = $this->pages->create($input->title, $input->slug);
        if ($created instanceof CreateFailure) {
            $problem = match (true) {
                $created instanceof CreateDenied => Problem::permissionDenied($created->principalIsAnonymous),
                $created instanceof CreateRefused => match ($created) {
                    CreateRefused::TitleInvalid => Problem::fromViolations([new RequestViolation('/title', 'The title is one line of 1 to 200 characters.')]),
                    CreateRefused::SlugMalformed => Problem::fromViolations([new RequestViolation('/slug', 'The slug has 1 to 100 lower-case letters, digits, and inner hyphens.')]),
                    CreateRefused::SlugReserved => WebsiteModel::slugReserved(),
                    CreateRefused::SlugTaken => WebsiteModel::slugTaken(),
                    CreateRefused::RandomnessFailed, CreateRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new WebsitePageReference($created));
    }
}
