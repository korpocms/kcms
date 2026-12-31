<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\JsonObjectFailure;
use Kcms\Core\Http\PublicApi\OperationHandler;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\Features\Packages\Domain\PublicApi\SaveUpdateModeDenied;
use Kcms\Features\Packages\Domain\PublicApi\SaveUpdateModeFailure;
use Kcms\Features\Packages\Domain\PublicApi\SaveUpdateModeRefused;
use Kcms\Features\Packages\Domain\PublicApi\UpdateMode;
use Kcms\Features\Packages\Presentation\Api\Models\HydrateUpdateModeSettingFailure;
use Kcms\Features\Packages\Presentation\Api\Models\UpdateModeSettingHydrator;
use Kcms\Features\Packages\Presentation\Api\Models\UpdatesModeSaveResponse;

/**
 * v1/packages.updates.mode.save: chooses whether found updates start by
 * themselves (PRD 003).
 */
final readonly class UpdatesModeSaveController implements OperationHandler
{
    public function __construct(private PackagesFacade $packages) {}

    public function handle(Request $request): Response
    {
        $body = $request->jsonObject();
        if ($body instanceof JsonObjectFailure) {
            return Problem::fromJsonObjectFailure($body)->toResponse();
        }
        $input = UpdateModeSettingHydrator::hydrate($body);
        if ($input instanceof HydrateUpdateModeSettingFailure) {
            return Problem::fromViolations($input->violations)->toResponse();
        }
        $failure = $this->packages->saveUpdateMode(match ($input->mode) {
            'automatic' => UpdateMode::Automatic,
            'manual' => UpdateMode::Manual,
            default => throw new Unrecoverable('the hydrator accepts only the modes of the spec'),
        });
        if ($failure instanceof SaveUpdateModeFailure) {
            $problem = match (true) {
                $failure instanceof SaveUpdateModeDenied => Problem::permissionDenied($failure->principalIsAnonymous),
                $failure instanceof SaveUpdateModeRefused => match ($failure) {
                    SaveUpdateModeRefused::StorageFailed => Problem::internalError(),
                },
            };

            return $problem->toResponse();
        }

        return Response::model(new UpdatesModeSaveResponse());
    }
}
