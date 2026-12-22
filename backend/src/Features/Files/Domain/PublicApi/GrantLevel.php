<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * What a grant allows on its directory (ADR 040): write includes read.
 */
enum GrantLevel: string
{
    case Read = 'read';
    case Write = 'write';
}
