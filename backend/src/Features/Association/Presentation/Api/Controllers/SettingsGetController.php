<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Domain\PublicApi\SettingsDenied;
use Kcms\Features\Association\Domain\PublicApi\SettingsFailure;
use Kcms\Features\Association\Domain\PublicApi\SettingsRefused;
use Kcms\Features\Association\Presentation\Api\Models\HydrateSettingsGetRequestFailure;
use Kcms\Features\Association\Presentation\Api\Models\SettingsGetRequestHydrator;

/**
 * v1/association.settings.get: reports the name, the addresses, the
 * version of the favicon, and the colour theme.
 */
final readonly class SettingsGetController implements OperationHandler
{
    public function __construct(private AssociationFacade $association) {}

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
        $settings = $this->association->settings();
        if ($settings instanceof SettingsFailure) {
            $problem = match (true) {
                $settings instanceof SettingsDenied => Problem::permissionDenied($settings->principalIsAnonymous),
                $settings instanceof SettingsRefused => match ($settings) {
                    SettingsRefused::DatabaseFailed, SettingsRefused::ConfigurationFailed, SettingsRefused::StorageFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(SettingsModel::of($settings));
    }
}
