<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The settings of the Dateiablage.
 */
final readonly class FilesSettingsView
{
    public function __construct(
        public int $activityRetentionMonths,
    ) {}
}
