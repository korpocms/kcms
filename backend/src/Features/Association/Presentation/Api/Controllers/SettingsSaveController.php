<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Domain\PublicApi\AssociationSettingsProblem;
use Kcms\Features\Association\Domain\PublicApi\AssociationSettingsRejected;
use Kcms\Features\Association\Domain\PublicApi\AssociationTheme;
use Kcms\Features\Association\Domain\PublicApi\SaveSettingsDenied;
use Kcms\Features\Association\Domain\PublicApi\SaveSettingsFailure;
use Kcms\Features\Association\Domain\PublicApi\SaveSettingsRefused;
use Kcms\Features\Association\Presentation\Api\Models\AssociationSettingsInputHydrator;
use Kcms\Features\Association\Presentation\Api\Models\HydrateAssociationSettingsInputFailure;

/**
 * v1/association.settings.save: replaces the name, the addresses, and
 * the colour theme. The
 * request's own Origin header, which the origin check has accepted
 * (ADR 030), must stay among the addresses. A refused value is answered
 * like an invalid field, with its JSON pointer (ADR 032).
 */
final readonly class SettingsSaveController implements OperationHandler
{
    public function __construct(private AssociationFacade $association) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = AssociationSettingsInputHydrator::hydrate($body);
        if ($input instanceof HydrateAssociationSettingsInputFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }

        $settings = $this->association->saveSettings(
            $input->name,
            $input->addresses,
            AssociationTheme::tryFrom($input->theme) ?? throw new Unrecoverable('the hydrator accepts only the themes of the spec'),
            $request->header('origin') ?? '',
        );
        if ($settings instanceof SaveSettingsFailure) {
            $problem = match (true) {
                $settings instanceof SaveSettingsDenied => Problem::permissionDenied($settings->principalIsAnonymous),
                $settings instanceof SaveSettingsRefused => match ($settings) {
                    SaveSettingsRefused::DatabaseFailed, SaveSettingsRefused::ConfigurationFailed, SaveSettingsRefused::StorageFailed => Problem::internalError(),
                },
                $settings instanceof AssociationSettingsRejected => Problem::fromViolations([self::violation($settings)]),
            };

            return $problem->toResponse();
        }

        return Response::model(SettingsModel::of($settings));
    }

    /**
     * The refused value as an invalid field with its JSON pointer, such
     * as /addresses/1.
     */
    private static function violation(AssociationSettingsRejected $rejected): RequestViolation
    {
        $address = '/addresses/'.($rejected->addressIndex ?? 0);

        return match ($rejected->problem) {
            AssociationSettingsProblem::NameNotOneLine => new RequestViolation('/name', 'The name is one line of text.'),
            AssociationSettingsProblem::NameTooLong => new RequestViolation('/name', 'The name has at most 100 characters.'),
            AssociationSettingsProblem::TooManyAddresses => new RequestViolation('/addresses', 'At most 10 addresses are allowed.'),
            AssociationSettingsProblem::AddressInvalid => new RequestViolation($address, 'An address is an http or https origin without a path, such as https://verein.example.'),
            AssociationSettingsProblem::MainAddressInsecure => new RequestViolation($address, 'The main address needs https, except on the local machine.'),
            AssociationSettingsProblem::AddressDuplicate => new RequestViolation($address, 'An earlier address is the same.'),
            AssociationSettingsProblem::RequestOriginMissing => new RequestViolation('/addresses', 'The addresses must include the one this page was opened with; otherwise the installation would refuse your next request.'),
        };
    }
}
