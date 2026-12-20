<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\Internal;

/**
 * Replaces a file in one step: the contents go to a temporary file in the
 * same directory, which is then renamed over the target. rename() within
 * one filesystem is atomic, so readers see the old or the new file, never
 * a partly written one.
 */
final class AtomicFile
{
    private function __construct() {}

    public static function write(string $path, string $contents): void
    {
        $directory = dirname($path);
        if (!is_dir($directory) && !@mkdir($directory, 0o770, true) && !is_dir($directory)) {
            throw new \RuntimeException(sprintf('Cannot create the directory %s.', $directory));
        }

        $temporary = sprintf('%s/.%s.%s.tmp', $directory, basename($path), bin2hex(random_bytes(6)));
        if (false === @file_put_contents($temporary, $contents, LOCK_EX)) {
            throw new \RuntimeException(sprintf('Cannot write the file %s.', $temporary));
        }
        @chmod($temporary, 0o640);
        if (!@rename($temporary, $path)) {
            @unlink($temporary);

            throw new \RuntimeException(sprintf('Cannot replace the file %s.', $path));
        }
    }
}
