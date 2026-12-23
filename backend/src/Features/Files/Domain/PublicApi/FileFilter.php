<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * One filter of a file search, such as `ordner:Vorstand` or
 * `-format:pdf`: a node matches if it matches one of the values, or,
 * negated, none of them (PRD 011).
 */
final readonly class FileFilter
{
    /**
     * @param list<string> $values
     */
    public function __construct(
        public array $values,
        public bool $negated = false,
    ) {}
}
