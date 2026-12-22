<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

enum NodeKind: string
{
    case Directory = 'directory';
    case File = 'file';
}
