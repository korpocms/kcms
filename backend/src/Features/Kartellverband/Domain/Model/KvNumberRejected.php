<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\Model;

final class KvNumberRejected extends \RuntimeException
{
    public function __construct(public readonly bool $taken, string $message)
    {
        parent::__construct($message);
    }
}
