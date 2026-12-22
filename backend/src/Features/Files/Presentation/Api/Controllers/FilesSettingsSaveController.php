<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\SaveSettingsDenied;
use Kcms\Features\Files\Domain\PublicApi\SaveSettingsRefused;
use Kcms\Features\Files\Presentation\Api\Models\FilesSettings;
use Kcms\Features\Files\Presentation\Api\Models\FilesSettingsHydrator;
use Kcms\Features\Files\Presentation\Api\Models\HydrateFilesSettingsFailure;

/**
 * v1/files.settings.save: replaces the retention of the activity log.
 * A refused retention is answered like an invalid field (ADR 032).
 */
final readonly class FilesSettingsSaveController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = FilesSettingsHydrator::hydrate($body);
        if ($input instanceof HydrateFilesSettingsFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->saveSettings($input->activityRetentionMonths);
        if (null !== $result) {
            $problem = match (true) {
                $result instanceof SaveSettingsDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SaveSettingsRefused => match ($result) {
                    SaveSettingsRefused::RetentionOutOfRange => Problem::fromViolations([new RequestViolation('/activityRetentionMonths', 'The retention lies between 1 and 120 months.')]),
                    SaveSettingsRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new FilesSettings($input->activityRetentionMonths));
    }
}
