<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Installation\Domain\PublicApi\SchemaStep;
use Kcms\Features\Installation\Presentation\Api\Models\InstallationErrorCode;

/**
 * The business errors of refused setup steps (ADR 032), shared by the
 * controllers. A missing claim is a business error, not 401: 401 means
 * that an operation needs a session.
 */
final class FailureProblem
{
    public static function wrongCode(): Problem
    {
        return Problem::businessError(InstallationErrorCode::WrongCode->value, 'The setup code is wrong.');
    }

    public static function claimMissing(): Problem
    {
        return Problem::businessError(InstallationErrorCode::ClaimMissing->value, 'Claim the setup with the setup code first.');
    }

    public static function setupFinished(): Problem
    {
        return self::wrongState('The setup is finished.');
    }

    public static function wrongState(string $detail): Problem
    {
        return Problem::businessError(InstallationErrorCode::WrongState->value, $detail);
    }

    /**
     * @param null|SchemaStep $step the failed step of the schema test; null if connecting failed
     */
    public static function connectionFailed(?SchemaStep $step, string $serverMessage): Problem
    {
        $reason = null === $step ? $serverMessage : sprintf('The database cannot %s: %s', self::action($step), $serverMessage);

        return Problem::businessError(InstallationErrorCode::ConnectionFailed->value, 'The database does not accept the connection: '.$reason);
    }

    public static function privilegeMissing(SchemaStep $step, string $serverMessage): Problem
    {
        return Problem::businessError(InstallationErrorCode::PrivilegeMissing->value, sprintf('The database user may not %s: %s', self::action($step), $serverMessage));
    }

    public static function administratorRejected(string $detail): Problem
    {
        return Problem::businessError(InstallationErrorCode::AdministratorRejected->value, $detail);
    }

    private static function action(SchemaStep $step): string
    {
        return match ($step) {
            SchemaStep::DropTables => 'drop tables',
            SchemaStep::CreateTables => 'create tables',
            SchemaStep::CreateForeignKeys => 'create foreign keys',
            SchemaStep::AlterTables => 'alter tables',
            SchemaStep::WriteRows => 'write rows',
        };
    }
}
