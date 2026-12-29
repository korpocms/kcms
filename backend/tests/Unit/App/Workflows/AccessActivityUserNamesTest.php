<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Workflows;

use Kcms\App\Workflows\AccessActivityUserNames;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Activity\Domain\Extensions\UserNamesFailure;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\MailFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingTransport;
use Kcms\Tests\Unit\Features\Access\Fakes\FixedParallelRequestLimit;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The names of the log's actors through Access. Names of a working
 * database are checked in ActivityApiTest.
 *
 * @internal
 *
 * @coversNothing
 */
final class AccessActivityUserNamesTest extends TestCase
{
    public function testAnUnreachableDatabaseFailsTheNames(): void
    {
        self::assertSame(UserNamesFailure::Failed, self::names()->names(['u-1']));
    }

    public function testNoIdsNeedNoDatabase(): void
    {
        self::assertSame([], self::names()->names([]));
    }

    /**
     * The names over an Access facade whose database cannot be reached,
     * for a caller without any permission: Access checks none for names.
     */
    private static function names(): AccessActivityUserNames
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::anonymous());
        $paths = ConfigurationFixtures::paths('/code', sys_get_temp_dir().'/kcms-activity-names', 'test');
        $configuration = new InstallationConfiguration($paths, new ConfigurationStore($paths->configDirectory()));

        return new AccessActivityUserNames(new AccessFacade(new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true), new FrozenClock(), $security, new NullLogger(), $configuration, MailFixtures::mailer($paths, new RecordingTransport()), [], [], new FixedParallelRequestLimit()));
    }
}
