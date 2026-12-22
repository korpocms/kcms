<?php

declare(strict_types=1);

namespace Kcms\Features\System\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\System\Domain\PublicApi\MailSettingsDenied;
use Kcms\Features\System\Domain\PublicApi\MailSettingsFailure;
use Kcms\Features\System\Domain\PublicApi\MailSettingsRefused;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Presentation\Api\Models\HydrateMailGetRequestFailure;
use Kcms\Features\System\Presentation\Api\Models\MailGetRequestHydrator;

/**
 * v1/system.mail.get: reports the mail settings without the password.
 */
final readonly class MailGetController implements OperationHandler
{
    public function __construct(private SystemFacade $system) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MailGetRequestHydrator::hydrate($body);
        if ($input instanceof HydrateMailGetRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $settings = $this->system->mailSettings();
        if ($settings instanceof MailSettingsFailure) {
            $problem = match (true) {
                $settings instanceof MailSettingsDenied => Problem::permissionDenied($settings->principalIsAnonymous),
                $settings instanceof MailSettingsRefused => match ($settings) {
                    MailSettingsRefused::SettingsUnreadable => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(MailSettingsModel::of($settings));
    }
}
