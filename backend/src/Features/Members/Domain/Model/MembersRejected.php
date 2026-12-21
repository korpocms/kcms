<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

final class MembersRejected extends \RuntimeException
{
    public function __construct(public readonly MembersRejection $rejection, string $message)
    {
        parent::__construct($message);
    }
}
