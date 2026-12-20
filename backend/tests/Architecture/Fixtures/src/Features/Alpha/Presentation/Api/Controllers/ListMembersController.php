<?php

declare(strict_types=1);

namespace Kcms\Features\Alpha\Presentation\Api\Controllers;

use Kcms\Features\Alpha\DataAccess\MemberTable;
use Kcms\Features\Alpha\Domain\PublicApi\AlphaFacade;
use Kcms\Features\Alpha\Presentation\Api\AlphaApiEntry;

final readonly class ListMembersController
{
    public function __construct(
        // Allowed: Presentation → own PublicApi.
        public AlphaFacade $facade,
        // Forbidden: Presentation → DataAccess.
        public MemberTable $table,
        // Forbidden: an Api subdirectory → the Api entry.
        public ?AlphaApiEntry $entry,
    ) {}
}
