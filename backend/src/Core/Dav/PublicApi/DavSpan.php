<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\PublicApi;

/**
 * The time an item of a calendar takes. An event without a duration ends
 * when it starts.
 */
final readonly class DavSpan
{
    /**
     * @param \DateTimeImmutable $end the first moment after the item
     */
    public function __construct(public \DateTimeImmutable $start, public \DateTimeImmutable $end) {}
}
