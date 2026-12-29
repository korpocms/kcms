<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Composition;

use Kcms\App\Composition\AssociationSenderIdentity;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Domain\PublicApi\NameFailure;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class AssociationSenderIdentityTest extends TestCase
{
    public function testANameThatCannotBeReadLeavesMailsWithoutName(): void
    {
        $paths = ConfigurationFixtures::paths('/srv/kcms/code', '/nonexistent/kcms-data', '1.0.0');
        $facade = new AssociationFacade(
            new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true),
            new InstallationConfiguration($paths, new ConfigurationStore($paths->configDirectory())),
            new FrozenClock(),
            new Security(new NullLogger()),
            new NullLogger(),
            $paths->storageDirectory().'/core/association',
        );
        $logger = new RecordingLogger();

        self::assertNull(new AssociationSenderIdentity($facade, $logger)->name());
        self::assertSame(['Reading the sender name failed'], $logger->messages());
        self::assertSame(NameFailure::DatabaseFailed, $logger->records[0]['context']['failure'] ?? null);
    }
}
