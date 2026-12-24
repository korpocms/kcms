<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Features\Files\Domain\Model\Level;

/**
 * A directory that grants a group access, with its path.
 */
final readonly class GrantedDirectory
{
    /**
     * @param string $path such as "/Bierwart/2026"
     */
    public function __construct(
        public string $id,
        public string $path,
        public Level $level,
    ) {}
}
