<?php

declare(strict_types=1);

namespace Kcms\Core\Database\Internal;

/**
 * One decoded value of a snapshot row; null is a value of its own.
 */
final readonly class SnapshotValue
{
    public function __construct(public float|int|string|null $value) {}
}
