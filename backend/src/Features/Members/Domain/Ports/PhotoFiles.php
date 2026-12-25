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

    #[\NoDiscard]
    public function write(string $memberId, PhotoCut $cut, string $bytes): ?WritePhotoFailure;

    /**
     * Removes both cuts of the member's photo; a missing one is no failure.
     */
    #[\NoDiscard]
    public function delete(string $memberId): ?DeletePhotoFailure;
}
