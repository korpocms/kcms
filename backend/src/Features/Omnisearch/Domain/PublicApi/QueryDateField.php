<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * The date of a result a date range compares (ADR 042).
 */
enum QueryDateField: string
{
    case Start = 'start';
    case End = 'end';
    case Uploaded = 'uploaded';
    case Changed = 'changed';
}
