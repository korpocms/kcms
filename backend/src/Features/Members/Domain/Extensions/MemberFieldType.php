<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * How the editor offers a field.
 */
enum MemberFieldType: string
{
    case Text = 'text';
    case Number = 'number';
    case Date = 'date';
    case Email = 'email';
    case Url = 'url';
}
