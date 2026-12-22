<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Model;

/**
 * Which addresses a circular reached. Sending stops at the first batch
 * that fails; its addresses and the later ones are not reached.
 */
final readonly class Delivery
{
    /**
     * @param list<string>       $reached
     * @param list<string>       $notReached
     * @param null|DeliveryStage $failedStage the step that failed, null when every batch was sent
     * @param null|int           $smtpCode    the mail server's reply code, if it sent one
     */
    public function __construct(
        public array $reached,
        public array $notReached,
        public ?DeliveryStage $failedStage,
        public ?int $smtpCode,
    ) {}
}
