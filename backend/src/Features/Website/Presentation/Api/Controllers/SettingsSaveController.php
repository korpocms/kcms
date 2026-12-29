<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\SaveSettingsDenied;
use Kcms\Features\Website\Domain\PublicApi\SaveSettingsFailure;
use Kcms\Features\Website\Domain\PublicApi\SaveSettingsRefused;
use Kcms\Features\Website\Domain\PublicApi\SiteSettingsView;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\HydrateWebsiteSettingsFailure;
use Kcms\Features\Website\Presentation\Api\Models\SettingsSaveResponse;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteSettingsHydrator;

/**
 * v1/website.settings.save: stores the settings of the public site.
 */
final readonly class SettingsSaveController implements OperationHandler
{
    public function __construct(private WebsiteFacade $pages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = WebsiteSettingsHydrator::hydrate($body);
        if ($input instanceof HydrateWebsiteSettingsFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $failure = $this->pages->saveSettings(new SiteSettingsView($input->homepageId, $input->contactEmail));
        if ($failure instanceof SaveSettingsFailure) {
            $problem = match (true) {
                $failure instanceof SaveSettingsDenied => Problem::permissionDenied($failure->principalIsAnonymous),
                $failure instanceof SaveSettingsRefused => match ($failure) {
                    SaveSettingsRefused::ContactEmailInvalid => Problem::fromViolations([new RequestViolation('/contactEmail', 'This is no e-mail address.')]),
                    SaveSettingsRefused::HomepageRequired => Problem::fromViolations([new RequestViolation('/homepageId', 'A homepage is chosen, so there must be one.')]),
                    SaveSettingsRefused::UnknownPage => WebsiteModel::unknownPage(),
                    SaveSettingsRefused::NotPublished => WebsiteModel::notPublished(),
                    SaveSettingsRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new SettingsSaveResponse());
    }
}
