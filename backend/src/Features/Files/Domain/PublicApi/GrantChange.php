<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * One grant to set on a directory.
 */
final readonly class GrantChange
{
    /**
     * @param string $groupRef a position (semesters.position:<id>) or a status (members.status:<id>), ADR 036
     */
    public function __construct(
        public string $groupRef,
        public GrantLevel $level,
    ) {}
}
