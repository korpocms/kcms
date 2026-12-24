<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\SettingsDenied;
use Kcms\Features\Files\Domain\PublicApi\SettingsFailure;
use Kcms\Features\Files\Domain\PublicApi\SettingsRefused;
use Kcms\Features\Files\Presentation\Api\Models\FilesSettings;
use Kcms\Features\Files\Presentation\Api\Models\HydrateSettingsGetRequestFailure;
use Kcms\Features\Files\Presentation\Api\Models\SettingsGetRequestHydrator;

/**
 * v1/files.settings.get: the settings of the Dateiablage.
 */
final readonly class FilesSettingsGetController implements OperationHandler
{
    public function __construct(private FilesFacade $files) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = SettingsGetRequestHydrator::hydrate($body);
        if ($input instanceof HydrateSettingsGetRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $result = $this->files->settings();
        if ($result instanceof SettingsFailure) {
            $problem = match (true) {
                $result instanceof SettingsDenied => Problem::permissionDenied($result->principalIsAnonymous),
                $result instanceof SettingsRefused => match ($result) {
                    SettingsRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new FilesSettings($result->activityRetentionMonths));
    }
}
