<?php

declare(strict_types=1);

namespace Kcms\Tools\OpenApi;

/**
 * Writes generated files, or checks that the committed files match them
 * (ARCH-18). Files that carry the generator's marker but no longer have a
 * source are removed, or reported in check mode.
 */
final readonly class OutputSync
{
    public function __construct(
        private Layout $layout,
    ) {}

    /**
     * @return list<string> one line per difference, empty when the committed files are current
     */
    public function check(GeneratedOutput $output): array
    {
        $differences = [];
        foreach ($output->files as $path => $content) {
            $current = is_file($path) ? file_get_contents($path) : false;
            if (false === $current) {
                $differences[] = 'missing: '.$this->layout->relative($path);
            } elseif ($current !== $content) {
                $differences[] = 'differs: '.$this->layout->relative($path);
            }
        }
        foreach ($this->orphans($output) as $path) {
            $differences[] = 'without source: '.$this->layout->relative($path);
        }
        $this->writeIntermediates($output);

        return $differences;
    }

    /**
     * @return list<string> one line per written or removed file
     */
    public function write(GeneratedOutput $output): array
    {
        $changes = [];
        foreach ($output->files as $path => $content) {
            if (is_file($path) && file_get_contents($path) === $content) {
                continue;
            }
            self::put($path, $content);
            $changes[] = 'wrote: '.$this->layout->relative($path);
        }
        foreach ($this->orphans($output) as $path) {
            unlink($path);
            $changes[] = 'removed: '.$this->layout->relative($path);
        }
        $this->writeIntermediates($output);

        return $changes;
    }

    /**
     * @return list<string>
     */
    private function orphans(GeneratedOutput $output): array
    {
        $orphans = [];
        foreach ([[$this->layout->backendFeatures, 'php'], [$this->layout->frontendFeatures, 'ts']] as [$directory, $extension]) {
            foreach (self::files($directory, $extension) as $path) {
                if (!isset($output->files[$path]) && str_contains((string) file_get_contents($path, length: 512), Generator::MARKER)) {
                    $orphans[] = $path;
                }
            }
        }
        sort($orphans);

        return $orphans;
    }

    private function writeIntermediates(GeneratedOutput $output): void
    {
        foreach (self::files($this->layout->typeScriptSpecs, 'json') as $path) {
            if (!isset($output->intermediates[$path])) {
                unlink($path);
            }
        }
        foreach ($output->intermediates as $path => $content) {
            self::put($path, $content);
        }
    }

    /**
     * @return list<string>
     */
    private static function files(string $directory, string $extension): array
    {
        if (!is_dir($directory)) {
            return [];
        }
        $files = [];
        $iterator = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($directory, \FilesystemIterator::SKIP_DOTS));
        foreach ($iterator as $file) {
            if ($file instanceof \SplFileInfo && $file->isFile() && $extension === $file->getExtension()) {
                $files[] = $file->getPathname();
            }
        }

        return $files;
    }

    private static function put(string $path, string $content): void
    {
        $directory = dirname($path);
        if (!is_dir($directory) && !mkdir($directory, 0o777, true) && !is_dir($directory)) {
            throw new GenerationFailed("Cannot create {$directory}.");
        }
        if (false === file_put_contents($path, $content)) {
            throw new GenerationFailed("Cannot write {$path}.");
        }
    }
}
