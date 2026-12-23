<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * A condition on a time of a node: from the start, inclusive, to before
 * the end, exclusive; either side may be open.
 */
final readonly class TimeCondition
{
    public function __construct(
        public TimeField $field,
        public ?\DateTimeImmutable $from,
        public ?\DateTimeImmutable $before,
    ) {}
}
