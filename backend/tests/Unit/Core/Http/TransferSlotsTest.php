<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Http;

use Kcms\Core\Http\PublicApi\TakeSlotFailure;
use Kcms\Core\Http\PublicApi\TransferSlot;
use Kcms\Core\Http\PublicApi\TransferSlots;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\TestCase;

/**
 * The slots of ADR 041. A lock belongs to the file handle, and every
 * take() opens its own, so one process stands for several requests.
 *
 * @internal
 *
 * @coversNothing
 */
final class TransferSlotsTest extends TestCase
{
    private TemporaryDirectory $temporary;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testTheDirectoryIsCreatedOnDemand(): void
    {
        self::assertInstanceOf(TransferSlot::class, $this->slots(1)->take());
        self::assertDirectoryExists($this->temporary->path.'/cache/transfers');
    }

    public function testNoSlotIsLeftOnceAllAreTaken(): void
    {
        $first = $this->slots(2)->take();
        $second = $this->slots(2)->take();

        self::assertInstanceOf(TransferSlot::class, $first);
        self::assertInstanceOf(TransferSlot::class, $second);
        self::assertSame(TakeSlotFailure::AllTaken, $this->slots(2)->take());
    }

    public function testAReleasedSlotIsFreeAgain(): void
    {
        $first = $this->slots(2)->take();
        $second = $this->slots(2)->take();
        self::assertInstanceOf(TransferSlot::class, $first);
        self::assertInstanceOf(TransferSlot::class, $second);

        $first->release();

        $third = $this->slots(2)->take();
        self::assertInstanceOf(TransferSlot::class, $third);
        self::assertSame(TakeSlotFailure::AllTaken, $this->slots(2)->take());
    }

    public function testASlotWhoseRequestIsGoneIsFreeAgain(): void
    {
        $slot = $this->slots(1)->take();
        self::assertInstanceOf(TransferSlot::class, $slot);

        unset($slot);

        self::assertInstanceOf(TransferSlot::class, $this->slots(1)->take());
    }

    public function testADirectoryThatCannotBeCreatedIsUnavailable(): void
    {
        mkdir($this->temporary->path);
        file_put_contents($this->temporary->path.'/cache', '');

        self::assertSame(TakeSlotFailure::Unavailable, $this->slots(1)->take());
    }

    public function testALockFileThatCannotBeOpenedIsUnavailable(): void
    {
        mkdir($this->temporary->path.'/cache/transfers/slot-1.lock', 0o770, true);

        self::assertSame(TakeSlotFailure::Unavailable, $this->slots(1)->take());
    }

    private function slots(int $slots): TransferSlots
    {
        return new TransferSlots($this->temporary->path.'/cache/transfers', $slots);
    }
}
