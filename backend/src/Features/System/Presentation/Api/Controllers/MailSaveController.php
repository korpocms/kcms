<?php

declare(strict_types=1);

namespace Kcms\Features\System\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\System\Domain\PublicApi\MailEncryptionMode;
use Kcms\Features\System\Domain\PublicApi\MailSettingsProblem;
use Kcms\Features\System\Domain\PublicApi\MailSettingsRejected;
use Kcms\Features\System\Domain\PublicApi\SaveMailSettingsDenied;
use Kcms\Features\System\Domain\PublicApi\SaveMailSettingsFailure;
use Kcms\Features\System\Domain\PublicApi\SaveMailSettingsRefused;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Presentation\Api\Models\HydrateMailSettingsInputFailure;
use Kcms\Features\System\Presentation\Api\Models\MailHeader;
use Kcms\Features\System\Presentation\Api\Models\MailSettingsInputHydrator;

/**
 * v1/system.mail.save: replaces the mail settings. A refused value is
 * answered like an invalid field, with its JSON pointer (ADR 032).
 */
final readonly class MailSaveController implements OperationHandler
{
    /** The most headers the settings take, as the mail module allows. */
    private const int MAX_HEADERS = 20;

    public function __construct(private SystemFacade $system) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = MailSettingsInputHydrator::hydrate($body);
        if ($input instanceof HydrateMailSettingsInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $settings = $this->system->saveMailSettings(
            $input->host,
            $input->port,
            MailEncryptionMode::tryFrom($input->encryption) ?? throw new Unrecoverable('the hydrator accepts only the encryption modes of the spec'),
            $input->username,
            $input->password,
            $input->senderAddress,
            array_map(static fn (MailHeader $header): array => ['name' => $header->name, 'value' => $header->value], $input->headers),
            $input->batchSize,
        );
        if ($settings instanceof SaveMailSettingsFailure) {
            $problem = match (true) {
                $settings instanceof SaveMailSettingsDenied => Problem::permissionDenied($settings->principalIsAnonymous),
                $settings instanceof SaveMailSettingsRefused => match ($settings) {
                    SaveMailSettingsRefused::StoredSettingsUnreadable, SaveMailSettingsRefused::StorageFailed => Problem::internalError(),
                },
                $settings instanceof MailSettingsRejected => Problem::fromViolations([self::violation($settings)]),
            };

            return $problem->toResponse();
        }

        return Response::model(MailSettingsModel::of($settings));
    }

    /**
     * The refused value as an invalid field with its JSON pointer, such
     * as /headers/2/name.
     */
    private static function violation(MailSettingsRejected $rejected): RequestViolation
    {
        $header = '/headers/'.($rejected->headerIndex ?? 0);

        return match ($rejected->problem) {
            MailSettingsProblem::HostInvalid => new RequestViolation('/host', 'The host is no host name or IP address.'),
            MailSettingsProblem::PortInvalid => new RequestViolation('/port', 'The port lies outside 1 to 65535.'),
            MailSettingsProblem::UsernameInvalid => new RequestViolation('/username', 'The user name must not contain control characters.'),
            MailSettingsProblem::PasswordInvalid => new RequestViolation('/password', 'The password must not contain control characters.'),
            MailSettingsProblem::SenderAddressInvalid => new RequestViolation('/senderAddress', 'The sender address is no e-mail address.'),
            MailSettingsProblem::BatchSizeInvalid => new RequestViolation('/batchSize', 'The batch size lies outside 1 to 500.'),
            MailSettingsProblem::HeaderNameInvalid => new RequestViolation($header.'/name', 'A header name has only letters, digits, and hyphens, at most 64.'),
            MailSettingsProblem::HeaderNameReserved => new RequestViolation($header.'/name', 'The mail module sets this header itself.'),
            MailSettingsProblem::HeaderDuplicate => new RequestViolation($header.'/name', 'An earlier header has the same name.'),
            MailSettingsProblem::HeaderValueInvalid => new RequestViolation($header.'/value', 'A header value is one line of at most 998 bytes without control characters.'),
            MailSettingsProblem::TooManyHeaders => new RequestViolation('/headers', sprintf('At most %d headers are allowed.', self::MAX_HEADERS)),
        };
    }
}
