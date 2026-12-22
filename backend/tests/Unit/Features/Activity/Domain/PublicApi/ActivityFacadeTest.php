<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Activity\Domain\PublicApi;

use Kcms\Core\Logging\PublicApi\ReadLogChannelsFailure;
use Kcms\Core\Logging\PublicApi\ReadLogFailure;
use Kcms\Core\Logging\PublicApi\StoredLogEntry;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Activity\Domain\Internal\ResolveNamesFailure;
use Kcms\Features\Activity\Domain\PublicApi\ActivityFacade;
use Kcms\Features\Activity\Domain\PublicApi\ActivityPermission;
use Kcms\Features\Activity\Domain\PublicApi\Actor;
use Kcms\Features\Activity\Domain\PublicApi\ChannelsDenied;
use Kcms\Features\Activity\Domain\PublicApi\ChannelsUnavailable;
use Kcms\Features\Activity\Domain\PublicApi\LogDenied;
use Kcms\Features\Activity\Domain\PublicApi\LogEntryView;
use Kcms\Features\Activity\Domain\PublicApi\LogFilter;
use Kcms\Features\Activity\Domain\PublicApi\LogLevel;
use Kcms\Features\Activity\Domain\PublicApi\LogPage;
use Kcms\Features\Activity\Domain\PublicApi\LogUnavailable;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Activity\Fakes\FixedUserNames;
use Kcms\Tests\Unit\Features\Activity\Fakes\InMemoryLogReader;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17 for the Activity feature, and the paging of
 * the technical log.
 *
 * @internal
 *
 * @coversNothing
 */
final class ActivityFacadeTest extends TestCase
{
    /** The actor of the entries with even IDs that InMemoryLogReader writes. */
    private const string ANNA = '3f1c2a9e-0000-4000-8000-000000000001';

    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(ActivityFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(ActivityFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade(new InMemoryLogReader(), Principal::user(TestUserReference::of('u-1'), [ActivityPermission::ReadEvents->value]))));
        self::assertTrue($call(self::facade(new InMemoryLogReader(), Principal::anonymous())));
    }

    /**
     * @return iterable<string, array{\Closure(ActivityFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'log' => [static function (ActivityFacade $facade): ?bool {
            $page = $facade->log(new LogFilter(LogLevel::Warning), null);

            return $page instanceof LogDenied ? $page->principalIsAnonymous : null;
        }];

        yield 'channels' => [static function (ActivityFacade $facade): ?bool {
            $channels = $facade->channels();

            return $channels instanceof ChannelsDenied ? $channels->principalIsAnonymous : null;
        }];
    }

    public function testAFullPageNamesWhereTheNextOneStarts(): void
    {
        $reader = new InMemoryLogReader(InMemoryLogReader::entries(120));
        $facade = self::facade($reader);

        $first = $facade->log(new LogFilter(LogLevel::Warning), null);
        self::assertInstanceOf(LogPage::class, $first);
        self::assertCount(50, $first->entries);
        self::assertSame([120, 71], [$first->entries[0]->id, $first->entries[49]->id]);
        self::assertSame(71, $first->next);
        // One more than a page tells whether an older page exists.
        self::assertSame(51, $reader->queries[0]->limit);

        $second = $facade->log(new LogFilter(LogLevel::Warning), $first->next);
        self::assertInstanceOf(LogPage::class, $second);
        self::assertSame([70, 21, 21], [$second->entries[0]->id, $second->entries[49]->id, $second->next]);

        $last = $facade->log(new LogFilter(LogLevel::Warning), $second->next);
        self::assertInstanceOf(LogPage::class, $last);
        self::assertSame([20, 1, null], [$last->entries[0]->id, $last->entries[19]->id, $last->next]);
    }

    public function testAPageOfExactlyFiftyEntriesHasNoNext(): void
    {
        $page = self::facade(new InMemoryLogReader(InMemoryLogReader::entries(50)))->log(new LogFilter(LogLevel::Warning), null);

        self::assertInstanceOf(LogPage::class, $page);
        self::assertCount(50, $page->entries);
        self::assertNull($page->next);
    }

    public function testTheFilterReachesTheReader(): void
    {
        $reader = new InMemoryLogReader();
        $from = new \DateTimeImmutable('2026-12-15T10:00:00+00:00');
        $to = new \DateTimeImmutable('2026-12-22T10:00:00+00:00');

        $page = self::facade($reader)->log(new LogFilter(LogLevel::Error, 'http', $from, $to, str_repeat('a', 32)), 99);

        self::assertInstanceOf(LogPage::class, $page);
        [$query] = $reader->queries;
        self::assertSame(['emergency', 'alert', 'critical', 'error'], $query->levels);
        self::assertSame(['http', $from, $to, str_repeat('a', 32), 99], [$query->channel, $query->from, $query->to, $query->correlation, $query->before]);
    }

    public function testEntriesKeepTheirValues(): void
    {
        $page = self::facade(new InMemoryLogReader(InMemoryLogReader::entries(2, 'critical')), names: new FixedUserNames([self::ANNA => 'Anna Alt']))->log(new LogFilter(LogLevel::Debug), null);

        self::assertInstanceOf(LogPage::class, $page);
        self::assertEquals(new LogEntryView(
            2,
            new \DateTimeImmutable('2026-12-22T10:02:00+00:00'),
            LogLevel::Critical,
            'http',
            'Request failed',
            ['operation' => 'v1/members.get'],
            null,
            null,
            new Actor('3f1c2a9e-0000-4000-8000-000000000001', 'Anna Alt'),
            str_repeat('c', 32),
            new \DateTimeImmutable('2027-03-22T10:00:00+00:00'),
        ), $page->entries[0]);
        self::assertNull($page->entries[1]->actor);
    }

    public function testTheNamesOfAPageAreResolvedInOneCall(): void
    {
        $names = new FixedUserNames([self::ANNA => 'Anna Alt']);

        $page = self::facade(new InMemoryLogReader(InMemoryLogReader::entries(6)), names: $names)->log(new LogFilter(LogLevel::Warning), null);

        self::assertInstanceOf(LogPage::class, $page);
        self::assertSame([[self::ANNA]], $names->calls);
        self::assertEquals(
            [new Actor(self::ANNA, 'Anna Alt'), null, new Actor(self::ANNA, 'Anna Alt'), null, new Actor(self::ANNA, 'Anna Alt'), null],
            array_map(static fn (LogEntryView $entry): ?Actor => $entry->actor, $page->entries),
        );
    }

    public function testAPageWithoutActorsAsksForNoNames(): void
    {
        $names = new FixedUserNames([self::ANNA => 'Anna Alt']);

        $page = self::facade(new InMemoryLogReader(InMemoryLogReader::entries(1)), names: $names)->log(new LogFilter(LogLevel::Warning), null);

        self::assertInstanceOf(LogPage::class, $page);
        self::assertSame([], $names->calls);
    }

    public function testADeletedUserHasNoName(): void
    {
        $page = self::facade(new InMemoryLogReader(InMemoryLogReader::entries(2)), names: new FixedUserNames(['someone-else' => 'Ben Berg']))->log(new LogFilter(LogLevel::Warning), null);

        self::assertInstanceOf(LogPage::class, $page);
        self::assertEquals(new Actor(self::ANNA, null), $page->entries[0]->actor);
    }

    public function testAPageWithResolvedNamesHasItsNames(): void
    {
        $page = self::facade(new InMemoryLogReader(InMemoryLogReader::entries(2)), names: new FixedUserNames([self::ANNA => 'Anna Alt']))->log(new LogFilter(LogLevel::Warning), null);

        self::assertInstanceOf(LogPage::class, $page);
        self::assertFalse($page->namesUnavailable);
    }

    public function testAFailedNameLookupKeepsThePageWithoutNames(): void
    {
        $logger = new RecordingLogger();

        $page = self::facade(new InMemoryLogReader(InMemoryLogReader::entries(4)), names: new FixedUserNames([self::ANNA => 'Anna Alt'], unavailable: true), logger: $logger)->log(new LogFilter(LogLevel::Warning), null);

        self::assertInstanceOf(LogPage::class, $page);
        self::assertCount(4, $page->entries);
        self::assertTrue($page->namesUnavailable);
        self::assertEquals([new Actor(self::ANNA, null), new Actor(self::ANNA, null)], [$page->entries[0]->actor, $page->entries[2]->actor]);
        self::assertSame([['level' => 'warning', 'message' => 'Actor names not resolved', 'context' => ['failure' => ResolveNamesFailure::NamesUnavailable]]], $logger->records);
    }

    public function testAnUnreadableLogMakesTheLogUnavailable(): void
    {
        $page = self::facade(new InMemoryLogReader(failure: ReadLogFailure::StoreUnreachable))->log(new LogFilter(LogLevel::Warning), null);

        self::assertSame(LogUnavailable::LogUnreadable, $page);
    }

    public function testAStoredEntryWithAnUnknownLevelMakesTheLogUnavailable(): void
    {
        $page = self::facade(new InMemoryLogReader(InMemoryLogReader::entries(1, 'fatal')))->log(new LogFilter(LogLevel::Warning), null);

        self::assertSame(LogUnavailable::LogUnreadable, $page);
    }

    public function testTheChannelsAreListedEachOnceSorted(): void
    {
        $entries = array_map(
            static fn (StoredLogEntry $entry, string $channel): StoredLogEntry => new StoredLogEntry($entry->id, $entry->time, $entry->level, $channel, $entry->message, $entry->context, $entry->event, $entry->params, $entry->actor, $entry->correlation, $entry->expiresAt),
            InMemoryLogReader::entries(4),
            ['http', 'database', 'http', 'plugin:gallery'],
        );

        self::assertSame(['database', 'http', 'plugin:gallery'], self::facade(new InMemoryLogReader($entries))->channels());
    }

    public function testUnreadableChannelsMakeTheChannelsUnavailable(): void
    {
        $channels = self::facade(new InMemoryLogReader(channelsFailure: ReadLogChannelsFailure::StoreUnreachable))->channels();

        self::assertSame(ChannelsUnavailable::LogUnreadable, $channels);
    }

    private static function facade(InMemoryLogReader $reader, ?Principal $principal = null, ?FixedUserNames $names = null, ?LoggerInterface $logger = null): ActivityFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate($principal ?? Principal::user(TestUserReference::of('u-1'), [ActivityPermission::ReadLog->value]));

        return new ActivityFacade($reader, $security, $logger ?? new NullLogger(), $names ?? new FixedUserNames());
    }
}
