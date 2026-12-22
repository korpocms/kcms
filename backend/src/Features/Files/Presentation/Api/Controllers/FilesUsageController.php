<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\RootUsageView;
use Kcms\Features\Files\Domain\PublicApi\UsageDenied;
use Kcms\Features\Files\Domain\PublicApi\UsageFailure;
use Kcms\Features\Files\Domain\PublicApi\UsageRefused;
use Kcms\Features\Files\Presentation\Api\Models\FilesRootUsage;
use Kcms\Features\Files\Presentation\Api\Models\FilesUsage;
use Kcms\Features\Files\Presentation\Api\Models\HydrateUsageRequestFailure;
use Kcms\Features\Files\Presentation\Api\Models\UsageRequestHydrator;

/**
 * v1/files.usage: the storage the Dateiablage uses.
 */
final readonly class FilesUsageController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = UsageRequestHydrator::hydrate($body);
        if ($input instanceof HydrateUsageRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->usage();
        if ($result instanceof UsageFailure) {
            $problem = match (true) {
                $result instanceof UsageDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof UsageRefused => match ($result) {
                    UsageRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new FilesUsage(
            array_map(static fn (RootUsageView $root): FilesRootUsage => new FilesRootUsage($root->id, $root->name, $root->size), $result->roots),
            $result->freeBytes,
        ));
    }
}
