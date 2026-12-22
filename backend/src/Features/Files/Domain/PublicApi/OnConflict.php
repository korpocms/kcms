<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * What an upload does when its name already exists in the directory
 * (ADR 040).
 */
enum OnConflict: string
{
    /** Refuse with the existing node, so the app can ask the user. */
    case Ask = 'ask';

    /** Overwrite the existing file in place; not supported yet. */
    case Replace = 'replace';

    /** Number the new name before its extension: "Haushalt (2).xlsx". */
    case KeepBoth = 'keepBoth';
}
