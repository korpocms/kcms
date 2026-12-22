<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Semesters\Domain\PublicApi\SaveSettingsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SaveSettingsRefused;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Presentation\Api\Models\HydrateSemestersSettingsFailure;
use Kcms\Features\Semesters\Presentation\Api\Models\SemestersSettings;
use Kcms\Features\Semesters\Presentation\Api\Models\SemestersSettingsHydrator;

/**
 * v1/semesters.settings.save: replaces the handover period. A refused
 * period is answered like an invalid field, with its JSON pointer
 * (ADR 032).
 */
final readonly class SettingsSaveController implements OperationHandler
{
    public function __construct(private SemestersFacade $semesters) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = SemestersSettingsHydrator::hydrate($body);
        if ($input instanceof HydrateSemestersSettingsFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $failure = $this->semesters->saveSettings($input->handoverDays);
        $problem = match (true) {
            null === $failure => null,
            $failure instanceof SaveSettingsDenied => Problem::permissionDenied($failure->principalIsAnonymous),
            $failure instanceof SaveSettingsRefused => match ($failure) {
                SaveSettingsRefused::HandoverDaysOutOfRange => Problem::fromViolations([new RequestViolation('/handoverDays', 'The handover period lies between 0 and 90 days.')]),
                SaveSettingsRefused::DatabaseFailed => Problem::internalError(),
            },
        };

        return null === $problem ? Response::model(new SemestersSettings($input->handoverDays)) : $problem->toResponse();
    }
}
