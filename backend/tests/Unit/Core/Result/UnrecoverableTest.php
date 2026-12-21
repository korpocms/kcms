<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Result;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class UnrecoverableTest extends TestCase
{
    public function testKeepsTheInvariantAndThePreviousThrowable(): void
    {
        $previous = new \RuntimeException('cause');
        $error = new Unrecoverable('The handler is registered.', $previous);

        self::assertSame('The handler is registered.', $error->getMessage());
        self::assertSame($previous, $error->getPrevious());
    }
}
