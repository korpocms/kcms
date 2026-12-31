<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * The state of the core's updates (PRD 003).
 */
final readonly class UpdatesOverview
{
    /**
     * @param string               $installedVersion "development" for the development release, which no update replaces
     * @param null|LastUpdateCheck $lastCheck        null before the first check
     * @param null|CompletedUpdate $lastCompleted    null before the first completed update
     * @param null|UpdateView      $update           null while KCMS is up to date
     */
    public function __construct(
        public string $installedVersion,
        public UpdateMode $mode,
        public ?LastUpdateCheck $lastCheck,
        public ?CompletedUpdate $lastCompleted,
        public ?UpdateView $update,
    ) {}
}
