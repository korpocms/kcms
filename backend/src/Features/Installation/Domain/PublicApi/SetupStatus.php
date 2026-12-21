<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

/**
 * The setup as the caller sees it.
 */
final readonly class SetupStatus
{
    public function __construct(
        public InstallationState $state,
        public ?SuggestedDatabase $database,
    ) {}
}
