<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

final readonly class ImportRejected implements Failure
{
    /**
     * @param list<SaveItemFailure> $causes
     */
    public function __construct(
        // Allowed: typed data.
        public int $line,
        // Forbidden: a list of nested failures.
        public array $causes,
    ) {}
}
