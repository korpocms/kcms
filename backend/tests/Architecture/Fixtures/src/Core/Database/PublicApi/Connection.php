<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Kcms\Core\Logging\PublicApi\Logger;
use Kcms\Features\Alpha\Domain\Model\Member;

final readonly class Connection
{
    public function __construct(
        // Allowed: a module listed in "uses".
        public Logger $logger,
        // Forbidden: core → feature.
        public ?Member $lastMember,
    ) {}
}
