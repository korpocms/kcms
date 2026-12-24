<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Performance;

use Kcms\Core\Performance\PublicApi\RequestStart;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class RequestStartTest extends TestCase
{
    public function testTheStartIsTheServersStamp(): void
    {
        self::assertSame(1_798_000_000.123, RequestStart::fromServer(['REQUEST_TIME_FLOAT' => 1_798_000_000.123])->unixSeconds);
    }

    /**
     * @param array<string, mixed> $server
     */
    #[DataProvider('serversWithoutAValidStamp')]
    public function testWithoutAValidStampTheRequestStartsNow(array $server): void
    {
        $before = microtime(true);
        $start = RequestStart::fromServer($server)->unixSeconds;

        self::assertGreaterThanOrEqual($before, $start);
        self::assertLessThanOrEqual(microtime(true), $start);
    }

    /**
     * @return array<string, array{array<string, mixed>}>
     */
    public static function serversWithoutAValidStamp(): array
    {
        return [
            'missing' => [[]],
            'a string' => [['REQUEST_TIME_FLOAT' => '1798000000.123']],
            'zero' => [['REQUEST_TIME_FLOAT' => 0.0]],
            'negative' => [['REQUEST_TIME_FLOAT' => -1.5]],
        ];
    }
}
