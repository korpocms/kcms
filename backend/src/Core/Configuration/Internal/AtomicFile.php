<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\Internal;

use Random\RandomException;

/**
 * Replaces a file in one step: the contents go to a temporary file in the
 * same directory, which is then renamed over the target. rename() within
 * one filesystem is atomic, so readers see the old or the new file, never
 * a partly written one.
 */
final class AtomicFile
{
    private function __construct() {}

    #[\NoDiscard]
    public static function write(string $path, string $contents): ?WriteFileFailure
    {
        $directory = dirname($path);
        if (!is_dir($directory) && !@mkdir($directory, 0o770, true) && !is_dir($directory)) {
            return WriteFileFailure::DirectoryNotCreated;
        }

        try {
            $suffix = bin2hex(random_bytes(6));
        } catch (RandomException) {
            return WriteFileFailure::RandomnessUnavailable;
        }
        $temporary = sprintf('%s/.%s.%s.tmp', $directory, basename($path), $suffix);
        if (false === @file_put_contents($temporary, $contents, LOCK_EX)) {
            return WriteFileFailure::TemporaryFileNotWritten;
        }
        @chmod($temporary, 0o640);
        if (!@rename($temporary, $path)) {
            @unlink($temporary);

            return WriteFileFailure::FileNotReplaced;
        }

        return null;
    }
}
