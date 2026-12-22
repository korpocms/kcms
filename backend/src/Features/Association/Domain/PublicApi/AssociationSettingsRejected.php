<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\PublicApi;

/**
 * A value of the settings was refused. Nothing was saved.
 */
final readonly class AssociationSettingsRejected implements SaveSettingsFailure
{
    /**
     * @param null|int $addressIndex the position of the refused address in the list, for the problems of one address
     */
    public function __construct(
        public AssociationSettingsProblem $problem,
        public ?int $addressIndex = null,
    ) {}
}
