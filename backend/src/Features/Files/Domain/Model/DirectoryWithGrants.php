<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * A directory with its parent, its name, and its own grants, as search
 * loads every directory at once to decide access along the paths
 * (ADR 044).
 */
final readonly class DirectoryWithGrants
{
    /**
     * @param null|string          $parentId null for a root
     * @param array<string, Level> $grants   the level by group reference
     */
    public function __construct(
        public string $id,
        public ?string $parentId,
        public string $name,
        public array $grants,
    ) {}
}
