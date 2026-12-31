<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Model;

/**
 * A Verteiler as the caller entered it, not yet checked.
 */
final readonly class ListDraft
{
    /**
     * @param list<SubjectRule> $rules
     */
    public function __construct(
        public string $name,
        public ?string $description,
        public bool $hidden,
        public array $rules,
    ) {}
}
