<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Features\Files\Domain\Model\Access;
use Kcms\Features\Files\Domain\Model\Level;
use Kcms\Features\Files\Domain\Model\PathStep;

/**
 * The only place that decides access in the Dateiablage (ADR 040). It is
 * pure: it gets the grants along a path, the principal, and whether the
 * principal is a manager, and reads nothing else.
 *
 * The path rule: reading a node needs read on every directory from its
 * root down to its directory, the node itself included if it is a
 * directory. Writing needs that, and write on the last directory of the
 * path. Grants do not inherit. Managers (files.manage, administrators)
 * pass every check.
 */
final class PathAccess
{
    private function __construct() {}

    /**
     * The access to the last directory of the path, and so to the files
     * in it: Write lets the principal change what is in that directory.
     * The empty path is the level above the roots, where only managers
     * create roots.
     *
     * For a directory D itself, read is evaluate(path to D); renaming,
     * moving, or deleting D needs write on evaluate(path to D's parent).
     *
     * @param list<PathStep> $path the directories from the root down, root first
     */
    public static function evaluate(array $path, Principal $principal, bool $isManager): Access
    {
        if ($isManager) {
            return Access::Write;
        }
        if ([] === $path) {
            return Access::None;
        }
        $level = null;
        foreach ($path as $step) {
            $level = self::levelOn($step, $principal);
            if (null === $level) {
                return Access::None;
            }
        }

        return Level::Write === $level ? Access::Write : Access::Read;
    }

    /**
     * Whether the principal may change the grants of a directory: those of
     * a root only managers, those of any other directory whoever may write
     * its parent (ADR 040).
     *
     * @param list<PathStep> $pathToParent the directories from the root down to the directory's parent; empty for a root
     */
    public static function canEditGrants(array $pathToParent, Principal $principal, bool $isManager): bool
    {
        return self::evaluate($pathToParent, $principal, $isManager)->canWrite();
    }

    /**
     * The highest level the principal's groups have on the directory, or
     * null if none of them has a grant.
     */
    private static function levelOn(PathStep $step, Principal $principal): ?Level
    {
        $level = null;
        foreach ($principal->groupReferences as $group) {
            $granted = $step->grants[$group] ?? null;
            if (Level::Write === $granted) {
                return Level::Write;
            }
            $level ??= $granted;
        }

        return $level;
    }
}
