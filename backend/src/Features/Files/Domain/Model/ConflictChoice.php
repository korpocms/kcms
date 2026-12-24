<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * What an upload or a move does when its name already exists in the
 * target directory (ADR 040).
 */
enum ConflictChoice: string
{
    /** Refuse with the existing node, so the app can ask the user. */
    case Ask = 'ask';

    /** Overwrite the existing file in place; a directory is never replaced. */
    case Replace = 'replace';

    /** Number the new name before its extension: "Haushalt (2).xlsx". */
    case KeepBoth = 'keepBoth';
}
