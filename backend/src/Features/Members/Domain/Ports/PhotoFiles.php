<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Ports;

use Kcms\Features\Members\Domain\Model\PhotoCut;

/**
 * The stored photos of members, one file per member and cut in
 * persistent storage (ADR 019).
 */
interface PhotoFiles
{
    #[\NoDiscard]
    public function read(string $memberId, PhotoCut $cut): ReadPhotoFailure|string;

    /**
     * Replaces the member's photo with original and its square cut, both
     * or, on a failure, as far as possible neither.
     */
    #[\NoDiscard]
    public function write(string $memberId, string $original, string $square): ?WritePhotoFailure;

    /**
     * Removes both cuts of the member's photo; a missing one is no failure.
     */
    #[\NoDiscard]
    public function delete(string $memberId): ?DeletePhotoFailure;
}
