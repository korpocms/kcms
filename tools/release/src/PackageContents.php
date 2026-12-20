<?php

declare(strict_types=1);

namespace Kcms\Tools\Release;

/**
 * Checks the staged contents of a package before it is archived. Publisher
 * tooling in tools/ is never part of a release package (ARCH-14).
 */
final class PackageContents
{
    /**
     * Top-level entries a package must not contain.
     */
    public const array FORBIDDEN = ['tools'];

    private function __construct() {}

    /**
     * Returns one problem per forbidden entry in the staged directory.
     *
     * @return list<string>
     */
    public static function problems(string $stagedDirectory): array
    {
        if (!is_dir($stagedDirectory)) {
            throw new \InvalidArgumentException(sprintf('Staged package directory "%s" does not exist.', $stagedDirectory));
        }

        $problems = [];
        foreach (self::FORBIDDEN as $entry) {
            if (file_exists($stagedDirectory.'/'.$entry) || is_link($stagedDirectory.'/'.$entry)) {
                $problems[] = sprintf('%s/ is publisher tooling and must not be packaged', $entry);
            }
        }

        return $problems;
    }
}
