<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * A group's access to a directory.
 */
final readonly class GrantView
{
    public function __construct(
        public GrantedGroupView $group,
        public GrantLevel $level,
    ) {}
}
