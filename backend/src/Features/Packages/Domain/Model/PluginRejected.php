<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * A plugin cannot be enabled. The message says why, for administrators.
 */
final class PluginRejected extends \RuntimeException
{
    public function __construct(string $message, ?\Throwable $previous = null)
    {
        parent::__construct($message, 0, $previous);
    }
}
