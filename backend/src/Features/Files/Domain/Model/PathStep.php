<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * One directory on the path from a root down to a node, with its own
 * grants (ADR 040).
 */
final readonly class PathStep
{
    /**
     * @param array<string, Level> $grants the level by group reference
     */
    public function __construct(
        public string $directoryId,
        public array $grants,
    ) {}
}
