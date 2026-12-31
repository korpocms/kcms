<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * The state of the core's updates on this installation.
 */
final readonly class CoreUpdates
{
    /**
     * @param null|SourceCheck   $lastCheck     null before the first check of the core's source
     * @param null|PackageUpdate $lastCompleted null before the first completed update
     * @param null|CurrentUpdate $current       null while the core is up to date
     */
    public function __construct(
        public string $installedVersion,
        public UpdateMode $mode,
        public ?SourceCheck $lastCheck,
        public ?PackageUpdate $lastCompleted,
        public ?CurrentUpdate $current,
    ) {}
}
