<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

/**
 * A database the installation cannot use, and the explanation for the
 * claimant and the log.
 */
final readonly class DatabaseTestFailure
{
    public function __construct(
        public DatabaseTestProblem $problem,
        public string $reason,
    ) {}
}
