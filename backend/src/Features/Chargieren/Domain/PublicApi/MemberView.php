<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

/**
 * A member who takes part in a Chargiertermin, or could.
 */
final readonly class MemberView
{
    public function __construct(
        public string $memberId,
        public string $name,
    ) {}
}
