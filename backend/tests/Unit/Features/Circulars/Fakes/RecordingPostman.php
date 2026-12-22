<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Circulars\Fakes;

use Kcms\Features\Circulars\Domain\Model\Circular;
use Kcms\Features\Circulars\Domain\Model\Delivery;
use Kcms\Features\Circulars\Domain\Model\DeliveryStage;
use Kcms\Features\Circulars\Domain\Ports\CircularPostman;

/**
 * Records the circulars it gets and delivers the first addresses up to
 * the limit; the rest fail at the recipient step with SMTP 452.
 */
final class RecordingPostman implements CircularPostman
{
    /** @var list<Circular> */
    public array $sent = [];

    public function __construct(
        private readonly bool $available = true,
        private readonly int $deliverable = PHP_INT_MAX,
    ) {}

    public function isAvailable(): bool
    {
        return $this->available;
    }

    public function accepts(string $address): bool
    {
        return false !== filter_var($address, FILTER_VALIDATE_EMAIL);
    }

    public function deliver(Circular $circular): Delivery
    {
        $this->sent[] = $circular;
        $reached = array_slice($circular->addresses, 0, $this->deliverable);
        $notReached = array_slice($circular->addresses, $this->deliverable);

        return [] === $notReached ? new Delivery($reached, [], null, null) : new Delivery($reached, $notReached, DeliveryStage::Recipient, 452);
    }
}
