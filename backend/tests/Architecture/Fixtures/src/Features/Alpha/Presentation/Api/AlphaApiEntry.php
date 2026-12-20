<?php

declare(strict_types=1);

namespace Kcms\Features\Alpha\Presentation\Api;

use Kcms\Core\Http\PublicApi\Request;
use Kcms\Features\Alpha\Domain\PublicApi\AlphaFacade;
use Kcms\Features\Alpha\Presentation\Api\Controllers\ListMembersController;

final readonly class AlphaApiEntry
{
    public function __construct(
        // Allowed: the entry → the Api subdirectories.
        public ListMembersController $controller,
        // Allowed: Presentation → own PublicApi.
        public AlphaFacade $facade,
        // Allowed: Presentation → presentation core PublicApi.
        public ?Request $request,
    ) {}
}
