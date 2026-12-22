<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Activity\Domain\Internal;

use Kcms\Features\Activity\Domain\Internal\JsonLinesExport;
use Kcms\Features\Activity\Domain\Model\Entry;
use Kcms\Features\Activity\Domain\Model\Level;
use PHPUnit\Framework\TestCase;

/**
 * The JSON Lines body of a log export and its two limits.
 *
 * @internal
 *
 * @coversNothing
 */
final class JsonLinesExportTest extends TestCase
{
    private const string ANNA = '3f1c2a9e-0000-4000-8000-000000000001';

    public function testEachEntryIsOneCompactLineWithTheActorAsItsId(): void
    {
        $body = new JsonLinesExport()->write([self::entry(2, actor: self::ANNA), self::entry(1)]);

        self::assertSame(
            '{"id":2,"time":"2026-12-22T09:02:00Z","level":"info","channel":"members","message":"Member renamed",'
            .'"context":{"member":"m-1","path":"/members/m-1"},"event":"members.renamed","params":{"from":"Müller"},'
            .'"actor":"3f1c2a9e-0000-4000-8000-000000000001","correlation":"cccccccccccccccccccccccccccccccc","expiresAt":"2027-03-22T09:00:00Z"}'."\n"
            .'{"id":1,"time":"2026-12-22T09:01:00Z","level":"info","channel":"members","message":"Member renamed",'
            .'"context":{"member":"m-1","path":"/members/m-1"},"event":"members.renamed","params":{"from":"Müller"},'
            .'"actor":null,"correlation":"cccccccccccccccccccccccccccccccc","expiresAt":"2027-03-22T09:00:00Z"}'."\n",
            $body->lines,
        );
        self::assertSame(2, $body->count);
        self::assertFalse($body->cut);
        self::assertEquals(new \DateTimeImmutable('2026-12-22T10:01:00+01:00'), $body->oldest);
    }

    public function testEmptyValuesAreObjectsAndMissingParamsNull(): void
    {
        $body = new JsonLinesExport()->write([self::entry(1, context: [], params: null)]);

        self::assertStringContainsString('"context":{},"event":"members.renamed","params":null,', $body->lines);
    }

    public function testNoEntriesGiveAnEmptyBody(): void
    {
        $body = new JsonLinesExport()->write([]);

        self::assertSame(['', 0, null, false], [$body->lines, $body->count, $body->oldest, $body->cut]);
    }

    public function testMoreEntriesThanTheLimitAreCut(): void
    {
        $export = new JsonLinesExport(maxEntries: 2);

        $body = $export->write([self::entry(3), self::entry(2), self::entry(1)]);

        self::assertSame(3, $export->readLimit());
        self::assertSame(2, $body->count);
        self::assertSame(2, substr_count($body->lines, "\n"));
        self::assertTrue($body->cut);
        self::assertEquals(self::entry(2)->time, $body->oldest);
    }

    public function testExactlyTheLimitIsNotCut(): void
    {
        $body = new JsonLinesExport(maxEntries: 2)->write([self::entry(2), self::entry(1)]);

        self::assertFalse($body->cut);
    }

    public function testTheBodyStopsBeforeItWouldExceedTheByteLimit(): void
    {
        $line = strlen(new JsonLinesExport()->write([self::entry(3)])->lines);

        $body = new JsonLinesExport(maxBytes: 2 * $line - 1)->write([self::entry(3), self::entry(2), self::entry(1)]);

        self::assertSame(1, $body->count);
        self::assertSame($line, strlen($body->lines));
        self::assertTrue($body->cut);
        self::assertEquals(self::entry(3)->time, $body->oldest);
    }

    public function testABodyOfExactlyTheByteLimitIsComplete(): void
    {
        $line = strlen(new JsonLinesExport()->write([self::entry(2)])->lines);

        $body = new JsonLinesExport(maxBytes: 2 * $line)->write([self::entry(2), self::entry(1)]);

        self::assertSame(2, $body->count);
        self::assertFalse($body->cut);
    }

    /**
     * @param array<string, mixed>      $context
     * @param null|array<string, mixed> $params
     */
    private static function entry(int $id, ?string $actor = null, array $context = ['member' => 'm-1', 'path' => '/members/m-1'], ?array $params = ['from' => 'Müller']): Entry
    {
        return new Entry(
            $id,
            new \DateTimeImmutable('2026-12-22T10:00:00+01:00')->modify("+{$id} minutes"),
            Level::Info,
            'members',
            'Member renamed',
            $context,
            'members.renamed',
            $params,
            $actor,
            str_repeat('c', 32),
            new \DateTimeImmutable('2027-03-22T10:00:00+01:00'),
        );
    }
}
