<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Database\PublicApi\Connection;
use Kcms\Features\Alpha\Domain\PublicApi\AlphaFacade;
use Kcms\Features\Beta\Domain\PublicApi\BetaFacade;

final readonly class MemberEventsWorkflow
{
    public function __construct(
        // Allowed: Workflows → feature PublicApi of several features.
        public AlphaFacade $alpha,
        public BetaFacade $beta,
        // Forbidden: Workflows reach only cross-cutting core modules.
        public Connection $connection,
    ) {}
}
