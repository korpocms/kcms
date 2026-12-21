<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * Reads a repository through the core networking module (ADR 024).
 */
interface RepositoryClient
{
    /**
     * The raw bytes of the file, at most $maxBytes.
     */
    #[\NoDiscard]
    public function fetch(string $url, int $maxBytes): FetchFailure|string;

    /**
     * Writes the file to $target, at most $maxBytes. Null on success.
     */
    #[\NoDiscard]
    public function download(string $url, string $target, int $maxBytes): ?DownloadPackageFailure;
}
