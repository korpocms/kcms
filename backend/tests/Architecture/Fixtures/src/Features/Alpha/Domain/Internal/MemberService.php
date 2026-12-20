<?php

declare(strict_types=1);

namespace Kcms\Features\Alpha\Domain\Internal;

use Kcms\Core\Logging\Internal\LineFormatter;
use Kcms\Core\Logging\PublicApi\Logger;
use Kcms\Features\Alpha\DataAccess\MemberTable;
use Kcms\Features\Alpha\Domain\Ports\MemberRepository;
use Kcms\Features\Beta\Domain\PublicApi\BetaFacade;

final readonly class MemberService
{
    public function __construct(
        // Allowed: Internal → own Ports.
        public MemberRepository $members,
        // Allowed: Internal → cross-cutting core PublicApi.
        public Logger $logger,
        // Forbidden: Internal → DataAccess.
        public MemberTable $table,
        // Forbidden: feature → core Internal.
        public LineFormatter $formatter,
        // Forbidden: feature → other feature, even its facade.
        public BetaFacade $beta,
    ) {}
}
