<?php

declare(strict_types=1);

namespace Kcms\Features\Alpha\Domain\PublicApi;

use Kcms\Features\Alpha\Domain\Internal\MemberService;

final readonly class AlphaFacade
{
    // Allowed: PublicApi → own Internal.
    public function __construct(public MemberService $service) {}
}
