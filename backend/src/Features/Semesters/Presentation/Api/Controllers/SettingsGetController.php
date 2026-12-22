<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SettingsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SettingsFailure;
use Kcms\Features\Semesters\Domain\PublicApi\SettingsUnavailable;
use Kcms\Features\Semesters\Presentation\Api\Models\HydrateSettingsGetRequestFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\SemestersSettings;
use Kcms\Features\Semesters\Presentation\Api\Models\SettingsGetRequestHydrator;

/**
 * v1/semesters.settings.get: reports the handover period.
 */
final readonly class SettingsGetController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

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

        $settings = $this->semesters->settings();
        if ($settings instanceof SettingsFailure) {
            $problem = match (true) {
                $settings instanceof SettingsDenied => Problem::permissionDenied($settings->principalIsAnonymous),
                $settings instanceof SettingsUnavailable => match ($settings) {
                    SettingsUnavailable::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new SemestersSettings($settings->handoverDays));
    }
}
