<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core;

/**
 * A directory below the system temp directory that a test creates and
 * removes with all its contents.
 */
final readonly class TemporaryDirectory
{
    public string $path;

    public function __construct()
    {
        $this->path = sys_get_temp_dir().'/kcms-test-'.bin2hex(random_bytes(6));
    }

    public function remove(): void
    {
        if (!is_dir($this->path)) {
            return;
        }
        $entries = new \RecursiveIteratorIterator(
            new \RecursiveDirectoryIterator($this->path, \FilesystemIterator::SKIP_DOTS),
            \RecursiveIteratorIterator::CHILD_FIRST,
        );
        foreach ($entries as $entry) {
            if ($entry instanceof \SplFileInfo) {
                $entry->isDir() ? rmdir($entry->getPathname()) : unlink($entry->getPathname());
            }
        }
        rmdir($this->path);
    }
}
