<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

enum SameSite: string
{
    case Strict = 'Strict';
    case Lax = 'Lax';
    case None = 'None';
}
