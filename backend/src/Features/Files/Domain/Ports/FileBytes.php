<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Ports;

/**
 * The bytes of the files, stored under the node ID (ADR 040). Client
 * names never reach a file system path.
 */
interface FileBytes
{
    /**
     * Moves the file at the temporary path to the node's place, so that
     * readers see either the old or the new bytes, never a part.
     */
    #[\NoDiscard]
    public function store(string $id, string $temporaryPath): ?StoreBytesFailure;

    /**
     * Where the node's bytes are, whether they exist or not.
     */
    public function path(string $id): string;

    /**
     * Removes the node's bytes; bytes that do not exist count as removed.
     */
    #[\NoDiscard]
    public function delete(string $id): ?DeleteBytesFailure;

    /**
     * The free space of the storage in bytes, or null where the host does
     * not tell.
     */
    public function freeBytes(): ?int;
}
