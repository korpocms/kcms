<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Workflows;

use Kcms\App\Workflows\ChargierenFeedEntries;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Events\Domain\Extensions\FurtherEntriesFailure;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Chargieren\Fakes\StubDirectories;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The Chargiertermine for the feed without a database: who has none, and
 * that a failure is no empty list. The entries themselves are checked in
 * the integration test CalendarSyncTest.
 *
 * @internal
 *
 * @coversNothing
 */
final class ChargierenFeedEntriesTest extends TestCase
{
    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        self::assertSame(FurtherEntriesFailure::Failed, self::entries(['chargieren.view'], new RecordingLogger())->entries());
    }

    public function testNothingIsLentToWhoMaySeeNoChargiertermine(): void
    {
        $log = new RecordingLogger();

        self::assertSame([], self::entries(['events.view', 'events.internal.view'], $log)->entries());
        self::assertSame([], $log->messages());
    }

    /**
     * @param list<string> $permissions
     */
    private static function entries(array $permissions, RecordingLogger $log): ChargierenFeedEntries
    {
        $security = new Security($log);
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions, ['members.member:m-1']));
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
        $directories = new StubDirectories();

        return new ChargierenFeedEntries(new ChargierenFacade($persistence, new FrozenClock(), $security, new NullLogger(), $directories, $directories));
    }
}
