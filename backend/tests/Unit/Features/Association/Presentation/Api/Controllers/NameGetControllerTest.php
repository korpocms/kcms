<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Association\Presentation\Api\Controllers;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Presentation\Api\Controllers\NameGetController;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The answers of v1/association.name.get that the kernel test cannot
 * reach: a refused body and an unreachable database.
 *
 * @internal
 *
 * @coversNothing
 */
final class NameGetControllerTest extends TestCase
{
    public function testAnUnknownFieldIsABadRequest(): void
    {
        self::assertSame(400, self::controller()->handle(self::request('{"name":"Corps Beispiel"}'))->status);
    }

    public function testAnUnreachableDatabaseIsAnInternalError(): void
    {
        self::assertSame(500, self::controller()->handle(self::request('{}'))->status);
    }

    private static function request(string $body): Request
    {
        return new Request('POST', '/api/v1/association.name.get', ['content-type' => 'application/json'], $body);
    }

    private static function controller(): NameGetController
    {
        $paths = ConfigurationFixtures::paths('/srv/kcms/code', '/nonexistent/kcms-data', '1.0.0');

        return new NameGetController(new AssociationFacade(
            new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true),
            new InstallationConfiguration($paths, new ConfigurationStore($paths->configDirectory())),
            new FrozenClock(),
            new Security(new NullLogger()),
            new NullLogger(),
            $paths->storageDirectory().'/core/association',
        ));
    }
}
