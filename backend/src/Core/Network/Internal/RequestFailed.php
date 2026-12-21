<?php

declare(strict_types=1);

namespace Kcms\Core\Network\Internal;

/**
 * A request of the Internal unit that was refused or failed. The PublicApi
 * turns it into NetworkFailed.
 */
final class RequestFailed extends \RuntimeException
{
    public function __construct(
        public readonly bool $refused,
        string $reason,
    ) {
        parent::__construct($reason);
    }

    public static function refused(string $reason): self
    {
        return new self(true, $reason);
    }

    public static function unreachable(string $reason): self
    {
        return new self(false, $reason);
    }
}
