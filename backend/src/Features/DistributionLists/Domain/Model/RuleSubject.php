<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Model;

/**
 * The status or position a rule applies to, by its ID in the feature that
 * owns it.
 */
final readonly class RuleSubject
{
    public function __construct(
        public SubjectKind $kind,
        public string $ref,
    ) {}

    public static function status(string $statusId): self
    {
        return new self(SubjectKind::Status, $statusId);
    }

    public static function position(string $positionId): self
    {
        return new self(SubjectKind::Position, $positionId);
    }

    public function equals(self $other): bool
    {
        return $this->kind === $other->kind && $this->ref === $other->ref;
    }
}
