<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Presentation\Api\Controllers;

use Kcms\Features\Installation\Domain\PublicApi\SetupStatus;
use Kcms\Features\Installation\Presentation\Api\Models\InstallationStatus;
use Kcms\Features\Installation\Presentation\Api\Models\InstallationStatusDatabase;

/**
 * Maps the facade's setup status to the API model.
 */
final class StatusModel
{
    public static function of(SetupStatus $status): InstallationStatus
    {
        $database = $status->database;

        return new InstallationStatus(
            $status->state->value,
            null === $database ? null : new InstallationStatusDatabase($database->host, $database->port, $database->name, $database->user),
        );
    }
}
