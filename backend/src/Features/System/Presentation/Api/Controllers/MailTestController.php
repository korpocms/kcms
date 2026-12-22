<?php

declare(strict_types=1);

namespace Kcms\Features\System\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\System\Domain\PublicApi\MailDeliveryStep;
use Kcms\Features\System\Domain\PublicApi\SendTestMailDenied;
use Kcms\Features\System\Domain\PublicApi\SendTestMailFailure;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Domain\PublicApi\TestMailNotDelivered;
use Kcms\Features\System\Domain\PublicApi\TestMailNotSent;
use Kcms\Features\System\Presentation\Api\Models\HydrateMailTestRequestFailure;
use Kcms\Features\System\Presentation\Api\Models\MailTestRequestHydrator;
use Kcms\Features\System\Presentation\Api\Models\SystemErrorCode;
use Kcms\Features\System\Presentation\Api\Models\TestMailSent;

/**
 * v1/system.mail.test: sends a test mail to the caller's own address.
 * A failure names the step at which the mail server failed and its reply
 * code; the server's own explanation is only in the log.
 */
final readonly class MailTestController implements OperationHandler
{
    public function __construct(private SystemFacade $system) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MailTestRequestHydrator::hydrate($body);
        if ($input instanceof HydrateMailTestRequestFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $recipient = $this->system->sendTestMail();
        if ($recipient instanceof SendTestMailFailure) {
            $problem = match (true) {
                $recipient instanceof SendTestMailDenied => Problem::permissionDenied($recipient->principalIsAnonymous),
                $recipient instanceof TestMailNotSent => match ($recipient) {
                    TestMailNotSent::MailUnavailable => Problem::businessError(SystemErrorCode::MailUnavailable->value, 'No mail server is configured.'),
                    TestMailNotSent::Failed => Problem::internalError(),
                },
                $recipient instanceof TestMailNotDelivered => Problem::businessError(SystemErrorCode::MailFailed->value, self::notDelivered($recipient)),
            };

            return $problem->toResponse();
        }

        return Response::model(new TestMailSent($recipient));
    }

    /**
     * What went wrong, for administrators, such as "The mail server
     * refused the login (SMTP 535).".
     */
    private static function notDelivered(TestMailNotDelivered $failure): string
    {
        $what = match ($failure->step) {
            MailDeliveryStep::Connect => 'The mail server could not be reached, or the encrypted connection failed',
            MailDeliveryStep::Authenticate => 'The mail server refused the login',
            MailDeliveryStep::Sender => 'The mail server refused the sender address',
            MailDeliveryStep::Recipient => 'The mail server refused the recipient',
            MailDeliveryStep::Message => 'The mail server refused the message',
            MailDeliveryStep::Other => 'The mail could not be sent',
        };

        return null === $failure->smtpCode ? $what.'.' : sprintf('%s (SMTP %d).', $what, $failure->smtpCode);
    }
}
