<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\Core\Logging\PublicApi\Logger;
use Kcms\Features\Alpha\Domain\Internal\MemberService;
use Kcms\Features\Alpha\Presentation\Api\AlphaApiEntry;
use Kcms\Features\Beta\Domain\PublicApi\BetaFacade;
use Kcms\Tools\Architecture\LintRuleMessage;

final readonly class Container
{
    public function __construct(
        // Allowed: Composition → feature presentation entries.
        public AlphaApiEntry $alphaApi,
        // Allowed: Composition → feature PublicApi.
        public BetaFacade $beta,
        // Allowed: Composition → core PublicApi.
        public Logger $logger,
        // Forbidden: app → feature internals.
        public MemberService $alphaService,
        // Forbidden: application code uses tools/ (ARCH-14 only; ARCH-15 ignores tools).
        public ?LintRuleMessage $toolsMessage,
    ) {}
}
