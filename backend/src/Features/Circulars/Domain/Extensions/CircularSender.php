<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Extensions;

/**
 * Who writes the circular: the caller, from the features that own members
 * and accounts.
 */
interface CircularSender
{
    #[\NoDiscard]
    public function sender(): CircularAuthor|SenderFailure;
}
