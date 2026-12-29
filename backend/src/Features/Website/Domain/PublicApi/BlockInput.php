<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * A block as the editor sends it, not checked yet.
 */
final readonly class BlockInput
{
    /**
     * @param array<string, mixed> $values by the name of their field
     */
    public function __construct(
        public string $id,
        public string $type,
        public array $values,
    ) {}
}
