<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Events\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Events\Domain\Extensions\SemesterCalendar;
use Kcms\Features\Events\Domain\Extensions\SemestersDenied as CalendarSemestersDenied;
use Kcms\Features\Events\Domain\Extensions\SemestersFailure as CalendarSemestersFailure;
use Kcms\Features\Events\Domain\Extensions\SemestersUnavailable as CalendarSemestersUnavailable;
use Kcms\Features\Events\Domain\PublicApi\DeleteEventDenied;
use Kcms\Features\Events\Domain\PublicApi\DeleteObligationDenied;
use Kcms\Features\Events\Domain\PublicApi\DuplicateEventDenied;
use Kcms\Features\Events\Domain\PublicApi\EventDenied;
use Kcms\Features\Events\Domain\PublicApi\EventInput;
use Kcms\Features\Events\Domain\PublicApi\EventsDenied;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\EventsPermission;
use Kcms\Features\Events\Domain\PublicApi\EventsRefused;
use Kcms\Features\Events\Domain\PublicApi\FeedFailure;
use Kcms\Features\Events\Domain\PublicApi\ObligationsDenied;
use Kcms\Features\Events\Domain\PublicApi\PersonalFeedDenied;
use Kcms\Features\Events\Domain\PublicApi\RenewPersonalFeedDenied;
use Kcms\Features\Events\Domain\PublicApi\ReorderObligationsDenied;
use Kcms\Features\Events\Domain\PublicApi\SaveEventDenied;
use Kcms\Features\Events\Domain\PublicApi\SaveObligationDenied;
use Kcms\Features\Events\Domain\PublicApi\SemestersDenied;
use Kcms\Features\Events\Domain\PublicApi\SemestersUnavailable;
use Kcms\Features\Events\Domain\PublicApi\SetSkippedDenied;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17: every method but the feed lookups is
 * protected, and each returns its denied failure for a user without the
 * feature's permissions, before it touches the database.
 *
 * @internal
 *
 * @coversNothing
 */
final class EventsFacadeTest extends TestCase
{
    public function testEveryMethodButTheFeedsIsProtected(): void
    {
        $protected = [];
        $unprotected = [];
        foreach (new \ReflectionClass(EventsFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if ($method->isConstructor()) {
                continue;
            }
            if ([] === $method->getAttributes(Unprotected::class)) {
                $protected[] = $method->getName();
            } else {
                $unprotected[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $protected);
        self::assertSame(['feedAccount', 'feed', 'occurrences'], $unprotected);
    }

    /**
     * @param \Closure(EventsFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade([])));
    }

    /**
     * @return iterable<string, array{\Closure(EventsFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'events' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->events(null, null)) instanceof EventsDenied ? $denied->principalIsAnonymous : null];

        yield 'event' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->event('e-1')) instanceof EventDenied ? $denied->principalIsAnonymous : null];

        yield 'saveEvent' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->saveEvent(self::input())) instanceof SaveEventDenied ? $denied->principalIsAnonymous : null];

        yield 'deleteEvent' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->deleteEvent('e-1')) instanceof DeleteEventDenied ? $denied->principalIsAnonymous : null];

        yield 'duplicateEvent' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->duplicateEvent('e-1')) instanceof DuplicateEventDenied ? $denied->principalIsAnonymous : null];

        yield 'setSkipped' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->setSkipped('e-1', '2027-01-05', true)) instanceof SetSkippedDenied ? $denied->principalIsAnonymous : null];

        yield 'semesters' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->semesters()) instanceof SemestersDenied ? $denied->principalIsAnonymous : null];

        yield 'obligations' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->obligations()) instanceof ObligationsDenied ? $denied->principalIsAnonymous : null];

        yield 'saveObligation' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->saveObligation(null, 'offiziell', 'o')) instanceof SaveObligationDenied ? $denied->principalIsAnonymous : null];

        yield 'reorderObligations' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->reorderObligations(['o-1'])) instanceof ReorderObligationsDenied ? $denied->principalIsAnonymous : null];

        yield 'deleteObligation' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->deleteObligation('o-1')) instanceof DeleteObligationDenied ? $denied->principalIsAnonymous : null];

        yield 'personalFeed' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->personalFeed()) instanceof PersonalFeedDenied ? $denied->principalIsAnonymous : null];

        yield 'renewPersonalFeed' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->renewPersonalFeed()) instanceof RenewPersonalFeedDenied ? $denied->principalIsAnonymous : null];
    }

    public function testAnUnknownSemesterIsRefused(): void
    {
        self::assertSame(EventsRefused::UnknownSemester, self::facade([EventsPermission::View])->events('sem-unknown', null));
    }

    public function testTheFailuresOfTheSemesterCalendarAreThoseOfTheFilter(): void
    {
        $denied = self::facade([EventsPermission::View], new CalendarSemestersDenied(false));
        $unavailable = self::facade([EventsPermission::View], CalendarSemestersUnavailable::Failed);

        self::assertInstanceOf(SemestersDenied::class, $denied->semesters());
        self::assertInstanceOf(EventsDenied::class, $denied->events('sem-1', null));
        self::assertSame(SemestersUnavailable::Failed, $unavailable->semesters());
        self::assertSame(EventsRefused::SemestersUnavailable, $unavailable->events('sem-1', null));
    }

    public function testAnUnreachableDatabaseIsAFailureOfTheFeed(): void
    {
        self::assertSame(FeedFailure::DatabaseFailed, self::facade([])->feed());
    }

    private static function input(): EventInput
    {
        $start = new \DateTimeImmutable('2027-01-16 19:15:00', new \DateTimeZone('UTC'));

        return new EventInput(null, 'Weihnachtskneipe', '', 'Kneipsaal', '', '', $start, $start->modify('+4 hours'), false, true, 'o-1', false, null);
    }

    /**
     * A facade whose database cannot be reached, for a user with the
     * permissions, and a semester calendar that answers with the
     * semesters.
     *
     * @param list<EventsPermission>           $permissions
     * @param array{}|CalendarSemestersFailure $semesters
     */
    private static function facade(array $permissions, array|CalendarSemestersFailure $semesters = []): EventsFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), array_map(static fn (EventsPermission $permission): string => $permission->permissionName(), $permissions)));
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new EventsFacade($persistence, new FrozenClock(), $security, new NullLogger(), new readonly class($semesters) implements SemesterCalendar {
            /**
             * @param array{}|CalendarSemestersFailure $semesters
             */
            public function __construct(private array|CalendarSemestersFailure $semesters) {}

            #[\NoDiscard]
            public function semesters(): array|CalendarSemestersFailure
            {
                return $this->semesters;
            }
        });
    }
}
