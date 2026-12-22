<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * The repository answered with a status other than 200.
 */
final readonly class FetchUnexpectedStatus implements FetchFailure
{
    public function __construct(public int $status) {}
}
