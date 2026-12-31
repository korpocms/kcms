<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Presentation;

use Kcms\App\Presentation\TransferLimit;
use Kcms\Core\Http\PublicApi\FileBody;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\TransferSlots;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class TransferLimitTest extends TestCase
{
    private TemporaryDirectory $temporary;

    private RecordingLogger $logger;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
        $this->logger = new RecordingLogger();
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testALargeFileIsRefusedWhileAnotherRequestHoldsTheSlot(): void
    {
        $first = $this->limit();
        $second = $this->limit();
        $large = self::file(TransferLimit::FREE_BYTES + 1);

        self::assertSame($large, self::admit($first, 'GET', $large));
        self::assertSame(503, self::admit($second, 'GET', $large)->status);

        $first->release();

        self::assertSame($large, self::admit($second, 'GET', $large));
        self::assertSame([], $this->logger->records);
    }

    #[DataProvider('responsesWithoutSlot')]
    public function testWhatSendsNoLargeBodyNeedsNoSlot(string $method, Response $response): void
    {
        $limit = new TransferLimit(
            static fn (): TransferSlots => self::fail('No slot may be asked for.'),
            $this->logger,
        );

        self::assertSame($response, self::admit($limit, $method, $response));
        $limit->release();
    }

    /**
     * @return iterable<string, array{string, Response}>
     */
    public static function responsesWithoutSlot(): iterable
    {
        yield 'a file of exactly 1 MiB' => ['GET', self::file(TransferLimit::FREE_BYTES)];

        yield 'a small range of a large file' => ['GET', new Response(206, file: new FileBody('/large.zip', 50_000_000, 65_536))];

        yield 'HEAD of a large file' => ['HEAD', self::file(20_000_000)];

        yield 'an unchanged file' => ['GET', new Response(304)];

        yield 'a body that is no file' => ['GET', new Response(200, [], str_repeat('x', TransferLimit::FREE_BYTES + 1))];
    }

    public function testALargeRangeNeedsASlot(): void
    {
        $first = $this->limit();
        $second = $this->limit();
        $range = new Response(206, file: new FileBody('/large.zip', 1_000, TransferLimit::FREE_BYTES + 1));

        self::assertSame($range, self::admit($first, 'GET', $range));
        self::assertSame(503, self::admit($second, 'GET', $range)->status);
    }

    public function testWithoutLockingThereIsNoLimitButAWarning(): void
    {
        mkdir($this->temporary->path);
        file_put_contents($this->temporary->path.'/transfers', '');
        $large = self::file(20_000_000);

        self::assertSame($large, self::admit($this->limit(), 'GET', $large));
        self::assertSame(['Large downloads not limited'], $this->logger->messages());
        self::assertSame('warning', $this->logger->records[0]['level']);
    }

    private function limit(): TransferLimit
    {
        return new TransferLimit(
            fn (): TransferSlots => new TransferSlots($this->temporary->path.'/transfers', 1),
            $this->logger,
        );
    }

    private static function admit(TransferLimit $limit, string $method, Response $response): Response
    {
        return $limit->admit(
            new Request($method, '/content/files/f-1/large.zip', ['host' => 'kcms.test']),
            $response,
            static fn (): Response => new Response(503),
        );
    }

    private static function file(int $length): Response
    {
        return new Response(200, file: new FileBody('/large.zip', 0, $length));
    }
}
