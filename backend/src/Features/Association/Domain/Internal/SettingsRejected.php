<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Internal;

use Kcms\Features\Association\Domain\Model\SettingsProblem;

/**
 * A value of the settings was refused. Nothing was saved.
 */
final readonly class SettingsRejected implements SaveFailure
{
    /**
     * @param null|int $addressIndex the position of the refused address in the list, for the problems of one address
     */
    public function __construct(
        public SettingsProblem $problem,
        public ?int $addressIndex = null,
    ) {}
}
