<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * How a run of the due jobs ended.
 */
enum JobsRunStatus: string
{
    case Ran = 'ran';
    case Locked = 'locked';
    case Failed = 'failed';
}
