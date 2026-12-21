<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * How one job ended in a run.
 */
enum JobRunOutcome: string
{
    case Done = 'done';
    case MoreWork = 'more-work';
    case Failed = 'failed';
}
