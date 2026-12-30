<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * The file cannot be imported: what is wrong, and where, as the names and
 * indexes that lead from the top of the file to the place, none for the
 * whole file.
 */
final readonly class PreviewImportInvalid implements PreviewImportFailure
{
    /**
     * @param list<int|string> $location such as ['organizations', 12, 'colours', 'stripes']
     */
    public function __construct(
        public array $location,
        public ImportFileProblem $problem,
    ) {}
}
