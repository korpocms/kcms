<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Import;

use Kcms\Core\Result\PublicApi\Failure;
use Kcms\Features\Organizations\Domain\Model\ImportFileFlaw;

/**
 * A file to import that cannot be read: what is wrong, and where, as the
 * names and indexes that lead from the top of the file to the place,
 * none for the whole file.
 */
final readonly class ParseImportFileFailure implements Failure
{
    /**
     * @param list<int|string> $location such as ['organizations', 12, 'colours', 'stripes']
     */
    public function __construct(
        public array $location,
        public ImportFileFlaw $flaw,
    ) {}

    /**
     * The place as people read it, such as organizations[12].colours.stripes,
     * empty for the whole file.
     */
    public function path(): string
    {
        $path = '';
        foreach ($this->location as $segment) {
            $path .= is_int($segment) ? '['.$segment.']' : ('' === $path ? '' : '.').$segment;
        }

        return $path;
    }
}
