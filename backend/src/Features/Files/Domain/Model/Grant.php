<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * A group's access to one directory (ADR 040): a position
 * (semesters.position:<id>) or a status (members.status:<id>), ADR 036.
 */
final readonly class Grant
{
    public function __construct(
        public string $groupRef,
        public Level $level,
    ) {}
}
