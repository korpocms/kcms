<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Ports;

use Kcms\Features\Circulars\Domain\Model\Circular;
use Kcms\Features\Circulars\Domain\Model\Delivery;

/**
 * Sends circulars through the association's mail server (ADR 031).
 */
interface CircularPostman
{
    /**
     * Whether a mail server is configured.
     */
    public function isAvailable(): bool;

    /**
     * Whether a mail can be sent to the address.
     */
    public function accepts(string $address): bool;

    /**
     * Sends the circular in BCC batches until one fails.
     */
    #[\NoDiscard]
    public function deliver(Circular $circular): DeliverFailure|Delivery;
}
