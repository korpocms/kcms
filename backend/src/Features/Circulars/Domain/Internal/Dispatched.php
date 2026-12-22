<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Internal;

use Kcms\Features\Circulars\Domain\Model\DeliveryStage;
use Kcms\Features\Circulars\Domain\Model\Person;

/**
 * The result of sending a circular, by member.
 */
final readonly class Dispatched
{
    /**
     * @param int                $reachedCount the members whose address the mail server accepted
     * @param list<Person>       $skipped      the chosen members without a usable address
     * @param list<Person>       $notReached   the members of the failed batch and the later ones
     * @param null|DeliveryStage $failedStage  null when every batch was sent
     */
    public function __construct(
        public int $reachedCount,
        public array $skipped,
        public array $notReached,
        public ?DeliveryStage $failedStage,
        public ?int $smtpCode,
    ) {}
}
