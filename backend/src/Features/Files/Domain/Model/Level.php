<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * What a grant allows on its directory (ADR 040): write includes read.
 */
enum Level: string
{
    case Read = 'read';
    case Write = 'write';
}
