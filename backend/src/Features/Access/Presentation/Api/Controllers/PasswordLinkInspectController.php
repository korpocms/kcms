<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\InspectPasswordLinkFailure;
use Kcms\Features\Access\Presentation\Api\Models\HydratePasswordLinkTokenFailure;
use Kcms\Features\Access\Presentation\Api\Models\PasswordLinkAccount;
use Kcms\Features\Access\Presentation\Api\Models\PasswordLinkTokenHydrator;

/**
 * v1/access.passwordLink.inspect: the account of a password link, without
 * using the link up.
 */
final readonly class PasswordLinkInspectController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PasswordLinkTokenHydrator::hydrate($body);
        if ($input instanceof HydratePasswordLinkTokenFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $view = $this->access->inspectPasswordLink($input->token);
        if ($view instanceof InspectPasswordLinkFailure) {
            $problem = match ($view) {
                InspectPasswordLinkFailure::InvalidLink => PasswordLinkModel::invalid(),
                InspectPasswordLinkFailure::CorruptRecord, InspectPasswordLinkFailure::DatabaseFailed => Problem::internalError(),
            };

            return $problem->toResponse();
        }

        return Response::model(new PasswordLinkAccount(PasswordLinkModel::kind($view->purpose), $view->displayName, $view->email));
    }
}
