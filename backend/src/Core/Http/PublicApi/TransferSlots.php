<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * Limits how many requests send a large file at once (ADR 041), without
 * a shared process: each slot is a lock on a file of its own. The
 * operating system frees the lock when PHP ends, even after a crash, so
 * no slot is ever lost.
 */
final readonly class TransferSlots
{
    /**
     * @param string $directory the directory of the lock files, created on demand
     * @param int    $slots     how many slots there are
     */
    public function __construct(
        private string $directory,
        private int $slots,
    ) {}

    /**
     * Takes a free slot. It never waits: a waiting request would occupy
     * the PHP worker that the limit keeps free.
     */
    #[\NoDiscard]
    public function take(): TakeSlotFailure|TransferSlot
    {
        if (!is_dir($this->directory) && !@mkdir($this->directory, 0o770, true) && !is_dir($this->directory)) {
            return TakeSlotFailure::Unavailable;
        }
        for ($number = 1; $number <= $this->slots; ++$number) {
            $lock = @fopen($this->directory.'/slot-'.$number.'.lock', 'c');
            if (false === $lock) {
                return TakeSlotFailure::Unavailable;
            }
            if (flock($lock, LOCK_EX | LOCK_NB, $isTaken)) {
                return new TransferSlot($lock);
            }
            fclose($lock);
            if (1 !== $isTaken) {
                return TakeSlotFailure::Unavailable;
            }
        }

        return TakeSlotFailure::AllTaken;
    }
}
