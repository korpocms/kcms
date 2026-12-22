<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\IssuedLinkOutcome;
use Kcms\Features\Access\Domain\PublicApi\IssuePasswordLinkDenied;
use Kcms\Features\Access\Domain\PublicApi\IssuePasswordLinkFailure;
use Kcms\Features\Access\Domain\PublicApi\IssuePasswordLinkRefused;
use Kcms\Features\Access\Domain\PublicApi\LinkDelivery;
use Kcms\Features\Access\Presentation\Api\Models\AccessErrorCode;
use Kcms\Features\Access\Presentation\Api\Models\HydratePasswordLinkRequestFailure;
use Kcms\Features\Access\Presentation\Api\Models\IssuedPasswordLink;
use Kcms\Features\Access\Presentation\Api\Models\PasswordLinkRequestHydrator;

/**
 * v1/access.passwordLinks.issue: issues a password link for an account
 * and mails it or returns it once, also when its mail failed.
 */
final readonly class PasswordLinksIssueController implements OperationHandler
{
    public function __construct(private AccessFacade $access) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = PasswordLinkRequestHydrator::hydrate($body);
        if ($input instanceof HydratePasswordLinkRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $link = $this->access->issuePasswordLink($input->id, 'mail' === $input->delivery ? LinkDelivery::Mail : LinkDelivery::Show);
        if ($link instanceof IssuePasswordLinkFailure) {
            $problem = match (true) {
                $link instanceof IssuePasswordLinkDenied => Problem::permissionDenied($link->principalIsAnonymous),
                $link instanceof IssuePasswordLinkRefused => match ($link) {
                    IssuePasswordLinkRefused::UnknownUser => UsersModel::unknownUser(),
                    IssuePasswordLinkRefused::MainAddressMissing => Problem::businessError(AccessErrorCode::MailUnavailable->value, 'The instance has no main address, which links in mails need.'),
                    IssuePasswordLinkRefused::MailNotConfigured => Problem::businessError(AccessErrorCode::MailUnavailable->value, 'No mail server is configured.'),
                    IssuePasswordLinkRefused::RandomnessFailed,
                    IssuePasswordLinkRefused::ConfigurationFailed,
                    IssuePasswordLinkRefused::DatabaseFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new IssuedPasswordLink(
            match ($link->outcome) {
                IssuedLinkOutcome::Mailed => 'mailed',
                IssuedLinkOutcome::MailFailed => 'mailFailed',
                IssuedLinkOutcome::Shown => 'shown',
            },
            PasswordLinkModel::kind($link->purpose),
            PasswordLinkModel::time($link->expiresAt),
            $link->url,
            null === $link->mailProblem ? null : PasswordLinkModel::mailProblem($link->mailProblem),
        ));
    }
}
