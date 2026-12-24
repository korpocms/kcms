<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Model;

/**
 * The PSR-3 level of a log entry, from the most to the least severe.
 */
enum Level: string
{
    case Emergency = 'emergency';
    case Alert = 'alert';
    case Critical = 'critical';
    case Error = 'error';
    case Warning = 'warning';
    case Notice = 'notice';
    case Info = 'info';
    case Debug = 'debug';
}
