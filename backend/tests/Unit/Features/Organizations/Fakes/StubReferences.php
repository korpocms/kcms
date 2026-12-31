<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Organizations\Fakes;

use Kcms\Features\Organizations\Domain\Extensions\OrganizationReferences;
use Kcms\Features\Organizations\Domain\Extensions\RefersToFailure;

/**
 * Answers for every organization as a test sets it: nothing refers to it
 * by default.
 */
final readonly class StubReferences implements OrganizationReferences
{
    public function __construct(private bool|RefersToFailure $answer = false) {}

    public function refersTo(string $organizationId): bool|RefersToFailure
    {
        return $this->answer;
    }
}
