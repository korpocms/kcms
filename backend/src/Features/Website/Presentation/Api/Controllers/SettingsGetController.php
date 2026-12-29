<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\SettingsDenied;
use Kcms\Features\Website\Domain\PublicApi\SettingsFailure;
use Kcms\Features\Website\Domain\PublicApi\SettingsRefused;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateSettingsGetRequestFailure;
use Kcms\Features\Website\Presentation\Api\Models\SettingsGetRequestHydrator;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteSettings;

/**
 * v1/website.settings.get: the settings of the public site.
 */
final readonly class SettingsGetController implements OperationHandler
{
    public function __construct(private WebsiteFacade $pages) {}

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

        $settings = $this->pages->settings();
        if ($settings instanceof SettingsFailure) {
            $problem = match (true) {
                $settings instanceof SettingsDenied => Problem::permissionDenied($settings->principalIsAnonymous),
                $settings instanceof SettingsRefused => match ($settings) {
                    SettingsRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new WebsiteSettings($settings->homepageId, $settings->contactEmail));
    }
}
