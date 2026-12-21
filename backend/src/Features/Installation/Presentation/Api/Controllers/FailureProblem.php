<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\HttpProblem;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFailed;
use Kcms\Features\Installation\Domain\PublicApi\InstallationProblem;
use Kcms\Features\Installation\Presentation\Api\Models\InstallationErrorCode;

/**
 * Maps a refused setup step to its business error (ADR 032). A missing
 * claim is a business error, not 401: 401 means that an operation needs a
 * session.
 */
final class FailureProblem
{
    public static function of(InstallationFailed $failed): HttpProblem
    {
        $code = match ($failed->problem) {
            InstallationProblem::WrongCode => InstallationErrorCode::WrongCode,
            InstallationProblem::ClaimMissing => InstallationErrorCode::ClaimMissing,
            InstallationProblem::ConnectionFailed => InstallationErrorCode::ConnectionFailed,
            InstallationProblem::WrongState => InstallationErrorCode::WrongState,
            InstallationProblem::AdministratorRejected => InstallationErrorCode::AdministratorRejected,
            InstallationProblem::PrivilegeMissing => InstallationErrorCode::PrivilegeMissing,
        };

        return new HttpProblem(Problem::businessError($code->value, $failed->getMessage()), $failed);
    }
}
