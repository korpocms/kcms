<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

final class SemestersRejected extends \RuntimeException
{
    public function __construct(public readonly SemestersRejection $rejection, string $message)
    {
        parent::__construct($message);
    }
}
