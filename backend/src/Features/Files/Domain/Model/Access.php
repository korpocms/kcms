<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * What a principal may do with a node, as PathAccess decides it (ADR 040).
 */
enum Access
{
    /** The node is hidden: it answers like a missing one (ADR 039). */
    case None;

    /** The node can be seen, opened, and downloaded. */
    case Read;

    /** The node can also be changed: below a directory, created, uploaded, renamed, moved, and deleted. */
    case Write;

    public function canRead(): bool
    {
        return self::None !== $this;
    }

    public function canWrite(): bool
    {
        return self::Write === $this;
    }
}
