<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * A slot taken from TransferSlots, held until release() or until the
 * object is gone, at the latest when the request ends.
 */
final readonly class TransferSlot
{
    /**
     * @param resource $lock the open, locked file of the slot
     */
    public function __construct(private mixed $lock) {}

    /**
     * Frees the slot for other requests. Called once.
     */
    public function release(): void
    {
        flock($this->lock, LOCK_UN);
        fclose($this->lock);
    }
}
