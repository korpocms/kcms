<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Model;

/**
 * Whether the members with a status or position are on a Verteiler, and
 * who may change it (PRD 014).
 */
enum Rule: string
{
    /** On the list, and nobody can change it. */
    case Always = 'always';

    /** On the list unless the member left it. */
    case OptOut = 'opt_out';

    /** On the list if the member joined it. */
    case OptIn = 'opt_in';

    /** On the list if someone added the member by hand. */
    case ByHand = 'by_hand';

    /** Never on the list. */
    case Never = 'never';

    /**
     * Whether it puts a member on the list more firmly than the other
     * rule: Immer, Abmeldbar, Anmeldbar, Von Hand, Nie.
     */
    public function isFirmerThan(self $other): bool
    {
        return $this->firmness() > $other->firmness();
    }

    /**
     * Whether a member with the rule joins and leaves the list themselves.
     */
    public function allowsChoice(): bool
    {
        return match ($this) {
            self::OptOut, self::OptIn => true,
            self::Always, self::ByHand, self::Never => false,
        };
    }

    /**
     * Whether others add and remove a member with the rule by hand.
     */
    public function allowsEntry(): bool
    {
        return self::ByHand === $this;
    }

    private function firmness(): int
    {
        return match ($this) {
            self::Always => 4,
            self::OptOut => 3,
            self::OptIn => 2,
            self::ByHand => 1,
            self::Never => 0,
        };
    }
}
