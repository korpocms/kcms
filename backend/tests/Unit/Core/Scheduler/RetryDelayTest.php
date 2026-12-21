<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Scheduler;

use Kcms\Core\Scheduler\Internal\RetryDelay;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class RetryDelayTest extends TestCase
{
    public function testTheDelayDoublesWithEveryFailureUpToADay(): void
    {
        self::assertSame(
            [60, 120, 240, 480, 960],
            array_map(RetryDelay::afterFailures(...), [1, 2, 3, 4, 5]),
        );
        self::assertSame(61_440, RetryDelay::afterFailures(11));
        self::assertSame(86_400, RetryDelay::afterFailures(12));
        self::assertSame(86_400, RetryDelay::afterFailures(1000));
    }
}
