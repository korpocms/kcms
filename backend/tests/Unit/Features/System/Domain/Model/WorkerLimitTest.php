<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\System\Domain\Model;

use Kcms\Features\System\Domain\Model\WorkerLimit;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The parallel requests of ADR 051 and the file transfers of ADR 041.
 *
 * @internal
 *
 * @coversNothing
 */
final class WorkerLimitTest extends TestCase
{
    #[DataProvider('parallelRequests')]
    public function testTheParallelRequestsGrowWithTheLogarithmOfTheWorkers(?int $workers, int $expected): void
    {
        self::assertSame($expected, WorkerLimit::parallelRequests($workers));
    }

    /**
     * @return iterable<string, array{null|int, int}>
     */
    public static function parallelRequests(): iterable
    {
        yield 'not set' => [null, 2];

        yield '1 worker' => [1, 1];

        foreach ([2 => 1, 3 => 1, 4 => 2, 5 => 2, 7 => 2, 8 => 3, 16 => 4, 32 => 5, 64 => 6] as $workers => $expected) {
            yield $workers.' workers' => [$workers, $expected];
        }
    }

    #[DataProvider('fileTransfers')]
    public function testTheFileTransfersTakeAtMostHalfTheWorkers(?int $workers, int $expected): void
    {
        self::assertSame($expected, WorkerLimit::fileTransfers($workers));
    }

    /**
     * @return iterable<string, array{null|int, int}>
     */
    public static function fileTransfers(): iterable
    {
        yield 'not set' => [null, 2];

        foreach ([1 => 1, 2 => 1, 3 => 1, 4 => 2, 5 => 2, 6 => 3, 15 => 7, 16 => 8, 17 => 8, 64 => 8] as $workers => $expected) {
            yield 'limit '.$workers => [$workers, $expected];
        }
    }
}
