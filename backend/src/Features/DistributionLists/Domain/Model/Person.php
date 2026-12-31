<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Model;

/**
 * A current member with what the rules of a Verteiler apply to: the
 * status in effect today and the positions held today.
 */
final readonly class Person
{
    /**
     * @param list<string> $positionIds
     */
    public function __construct(
        public string $memberRef,
        public ?string $statusId,
        public array $positionIds,
    ) {}

    /**
     * @return list<RuleSubject> the status first, then the positions
     */
    public function subjects(): array
    {
        return [
            ...(null === $this->statusId ? [] : [RuleSubject::status($this->statusId)]),
            ...array_map(RuleSubject::position(...), $this->positionIds),
        ];
    }
}
