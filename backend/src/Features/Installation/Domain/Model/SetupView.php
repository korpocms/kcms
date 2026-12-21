<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

/**
 * The setup as one caller sees it.
 */
final readonly class SetupView
{
    public function __construct(
        public SetupState $state,
        public ?DatabaseSuggestion $database = null,
    ) {}
}
