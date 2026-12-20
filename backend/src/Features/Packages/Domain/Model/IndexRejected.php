<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * Thrown when a repository index fails verification. The message explains
 * the reason for the log and never contains key material.
 */
final class IndexRejected extends \RuntimeException
{
    public function __construct(
        public readonly IndexRejection $reason,
        string $detail,
    ) {
        parent::__construct($detail);
    }
}
