<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Workflows;

use Kcms\App\Workflows\WebsiteUpcomingEvents;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Website\Domain\Extensions\UpcomingEventsFailure;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Events\Fakes\NoSemesters;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The events of the public pages without a database. Which dates a
 * principal sees is checked in the integration test UpcomingEventsTest.
 *
 * @internal
 *
 * @coversNothing
 */
final class WebsiteUpcomingEventsTest extends TestCase
{
    public function testAnUnreachableDatabaseIsLogged(): void
    {
        $logger = new RecordingLogger();

        self::assertSame(UpcomingEventsFailure::Failed, self::events(['events.view'], $logger)->next(5));
        self::assertCount(1, $logger->records);
    }

    public function testAPrincipalWithoutThePermissionSeesNoEvent(): void
    {
        $logger = new RecordingLogger();

        self::assertSame([], self::events([], $logger)->next(5));
        self::assertSame([], $logger->records);
    }

    /**
     * @param list<string> $permissions
     */
    private static function events(array $permissions, RecordingLogger $logger): WebsiteUpcomingEvents
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new WebsiteUpcomingEvents(new EventsFacade($persistence, new FrozenClock(), $security, new NullLogger(), new NoSemesters()), new FrozenClock(), $logger);
    }
}
