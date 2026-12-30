<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Events\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Events\Domain\PublicApi\CalendarFailure;
use Kcms\Features\Events\Domain\PublicApi\DeleteEventDenied;
use Kcms\Features\Events\Domain\PublicApi\DeleteObligationDenied;
use Kcms\Features\Events\Domain\PublicApi\DuplicateEventDenied;
use Kcms\Features\Events\Domain\PublicApi\EventDenied;
use Kcms\Features\Events\Domain\PublicApi\EventInput;
use Kcms\Features\Events\Domain\PublicApi\EventPageDenied;
use Kcms\Features\Events\Domain\PublicApi\EventPageRefused;
use Kcms\Features\Events\Domain\PublicApi\EventsDenied;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\EventsPermission;
use Kcms\Features\Events\Domain\PublicApi\EventsRefused;
use Kcms\Features\Events\Domain\PublicApi\EventSummariesDenied;
use Kcms\Features\Events\Domain\PublicApi\FeedFailure;
use Kcms\Features\Events\Domain\PublicApi\ObligationsDenied;
use Kcms\Features\Events\Domain\PublicApi\OccurrencesDenied;
use Kcms\Features\Events\Domain\PublicApi\OccurrencesRefused;
use Kcms\Features\Events\Domain\PublicApi\PersonalFeedDenied;
use Kcms\Features\Events\Domain\PublicApi\RenewPersonalFeedDenied;
use Kcms\Features\Events\Domain\PublicApi\ReorderObligationsDenied;
use Kcms\Features\Events\Domain\PublicApi\SaveEventDenied;
use Kcms\Features\Events\Domain\PublicApi\SaveObligationDenied;
use Kcms\Features\Events\Domain\PublicApi\SetDateCancelledDenied;
use Kcms\Features\Events\Domain\PublicApi\SetSkippedDenied;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Events\Fakes\NoSemesters;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17: every method but the feed lookups and the
 * calendar on devices is protected, and each returns its denied failure for a user without the
 * feature's permissions, before it touches the database.
 *
 * @internal
 *
 * @coversNothing
 */
final class EventsFacadeTest extends TestCase
{
    public function testEveryMethodButTheFeedsAndTheCalendarIsProtected(): void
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
        self::assertSame(['feedAccount', 'feed', 'calendar'], $unprotected);
    }

    /**
     * @param \Closure(EventsFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade([])));
        self::assertTrue($call(self::anonymousFacade()), 'A visitor without any permission is denied too.');
    }

    /**
     * @return iterable<string, array{\Closure(EventsFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'events' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->events('2027-01-01', '2027-02-01', null)) instanceof EventsDenied ? $denied->principalIsAnonymous : null];

        yield 'event' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->event('e-1')) instanceof EventDenied ? $denied->principalIsAnonymous : null];

        yield 'saveEvent' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->saveEvent(self::input())) instanceof SaveEventDenied ? $denied->principalIsAnonymous : null];

        yield 'deleteEvent' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->deleteEvent('e-1')) instanceof DeleteEventDenied ? $denied->principalIsAnonymous : null];

        yield 'eventSummaries' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->eventSummaries()) instanceof EventSummariesDenied ? $denied->principalIsAnonymous : null];

        yield 'duplicateEvent' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->duplicateEvent('e-1')) instanceof DuplicateEventDenied ? $denied->principalIsAnonymous : null];

        yield 'setSkipped' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->setSkipped('e-1', '2027-01-05', true)) instanceof SetSkippedDenied ? $denied->principalIsAnonymous : null];

        yield 'setDateCancelled' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->setDateCancelled('e-1', '2027-01-05', true)) instanceof SetDateCancelledDenied ? $denied->principalIsAnonymous : null];

        yield 'obligations' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->obligations()) instanceof ObligationsDenied ? $denied->principalIsAnonymous : null];

        yield 'saveObligation' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->saveObligation(null, 'offiziell', 'o')) instanceof SaveObligationDenied ? $denied->principalIsAnonymous : null];

        yield 'reorderObligations' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->reorderObligations(['o-1'])) instanceof ReorderObligationsDenied ? $denied->principalIsAnonymous : null];

        yield 'deleteObligation' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->deleteObligation('o-1')) instanceof DeleteObligationDenied ? $denied->principalIsAnonymous : null];

        yield 'personalFeed' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->personalFeed()) instanceof PersonalFeedDenied ? $denied->principalIsAnonymous : null];

        yield 'renewPersonalFeed' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->renewPersonalFeed()) instanceof RenewPersonalFeedDenied ? $denied->principalIsAnonymous : null];

        yield 'occurrences' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->occurrences('2027-01-01', '2027-02-01')) instanceof OccurrencesDenied ? $denied->principalIsAnonymous : null];

        yield 'eventPage' => [static fn (EventsFacade $facade): ?bool => ($denied = $facade->eventPage('2027-01-16-kneipe')) instanceof EventPageDenied ? $denied->principalIsAnonymous : null];
    }

    public function testRangesOfDaysAreChecked(): void
    {
        $facade = self::facade([EventsPermission::View, EventsPermission::Manage]);

        self::assertSame(EventsRefused::InvalidRange, $facade->events('2027-02-01', '2027-01-01', null));
        self::assertSame(OccurrencesRefused::InvalidRange, $facade->occurrences('2027-02-01', '2027-01-01'));
        self::assertSame(OccurrencesRefused::InvalidRange, $facade->occurrences('2027-01-01', '2028-02-06'), 'At most 400 days.');
        self::assertSame(OccurrencesRefused::DatabaseFailed, $facade->occurrences('2027-01-01', '2028-02-05'));
    }

    public function testAPageNeedsTheDatabaseAfterThePermission(): void
    {
        self::assertSame(EventPageRefused::DatabaseFailed, self::facade([EventsPermission::View])->eventPage('2027-01-16-kneipe'));
    }

    public function testAnUnreachableDatabaseIsAFailureOfTheFeed(): void
    {
        self::assertSame(FeedFailure::DatabaseFailed, self::facade([])->feed());
    }

    public function testAnUnreachableDatabaseIsNeverAnEmptyCalendar(): void
    {
        self::assertSame(CalendarFailure::DatabaseFailed, self::facade([EventsPermission::View])->calendar());
        self::assertSame(CalendarFailure::DatabaseFailed, self::facade([])->calendar());
    }

    public function testTheCalendarOfAnAnonymousPrincipalIsEmptyEvenWithThePermission(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::anonymous([EventsPermission::View->permissionName(), EventsPermission::InternalView->permissionName()]));

        self::assertSame([], self::facadeFor($security)->calendar(), 'A revoked device or a blocked account.');
    }

    private static function input(): EventInput
    {
        $start = new \DateTimeImmutable('2027-01-16 19:15:00', new \DateTimeZone('UTC'));

        return new EventInput(null, 'Weihnachtskneipe', '', 'Kneipsaal', '', '', $start, $start->modify('+4 hours'), false, true, 'o-1', false, null);
    }

    /**
     * A facade whose database cannot be reached, for a user with the
     * permissions.
     *
     * @param list<EventsPermission> $permissions
     */
    private static function facade(array $permissions): EventsFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), array_map(static fn (EventsPermission $permission): string => $permission->permissionName(), $permissions)));

        return self::facadeFor($security);
    }

    /**
     * A facade whose database cannot be reached, for a visitor without
     * any permission.
     */
    private static function anonymousFacade(): EventsFacade
    {
        return self::facadeFor(new Security(new NullLogger()));
    }

    private static function facadeFor(Security $security): EventsFacade
    {
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new EventsFacade($persistence, new FrozenClock(), $security, new NullLogger(), new NoSemesters());
    }
}
