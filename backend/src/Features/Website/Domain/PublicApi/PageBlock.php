<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * One block of a page. This release may not know its type.
 */
final readonly class PageBlock
{
    public function __construct(
        public string $id,
        public string $type,
        public BlockValues $values,
    ) {}
}
