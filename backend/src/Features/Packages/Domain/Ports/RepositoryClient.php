<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Features\Packages\Domain\Model\UpdateRejected;

/**
 * Reads a repository through the core networking module (ADR 024).
 */
interface RepositoryClient
{
    /**
     * The raw bytes of the file, at most $maxBytes.
     *
     * @throws UpdateRejected
     */
    public function fetch(string $url, int $maxBytes): string;

    /**
     * Writes the file to $target, at most $maxBytes.
     *
     * @throws UpdateRejected
     */
    public function download(string $url, string $target, int $maxBytes): void;
}
