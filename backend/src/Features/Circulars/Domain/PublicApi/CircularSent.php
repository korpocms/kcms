<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\PublicApi;

/**
 * Who a circular reached (PRD 009). After a failed batch, notReached
 * names the members to send the rest to.
 */
final readonly class CircularSent
{
    /**
     * @param int                      $reachedCount the members whose address the mail server accepted
     * @param list<CircularPerson>     $skipped      the chosen members without a usable address
     * @param list<CircularPerson>     $notReached   the members of the failed batch and the later ones
     * @param ?CircularDeliveryProblem $failure      why a batch failed; null when every batch was sent
     */
    public function __construct(
        public int $reachedCount,
        public array $skipped,
        public array $notReached,
        public ?CircularDeliveryProblem $failure,
    ) {}
}
