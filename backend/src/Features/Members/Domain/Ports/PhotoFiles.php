<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Ports;

/**
 * The stored photos of members, one file per member in persistent
 * storage (ADR 019).
 */
interface PhotoFiles
{
    #[\NoDiscard]
    public function read(string $memberId): ReadPhotoFailure|string;

    #[\NoDiscard]
    public function write(string $memberId, string $bytes): ?WritePhotoFailure;

    /**
     * Removes the member's photo; a missing one is no failure.
     */
    #[\NoDiscard]
    public function delete(string $memberId): ?DeletePhotoFailure;
}
