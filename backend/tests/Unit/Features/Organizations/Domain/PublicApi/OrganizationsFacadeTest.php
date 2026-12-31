<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Organizations\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Organizations\Domain\PublicApi\ApplyImportDenied;
use Kcms\Features\Organizations\Domain\PublicApi\ApplyImportInvalid;
use Kcms\Features\Organizations\Domain\PublicApi\ApplyImportUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\ColourInput;
use Kcms\Features\Organizations\Domain\PublicApi\ColoursDenied;
use Kcms\Features\Organizations\Domain\PublicApi\ColoursUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\ContactDetailsView;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteColourDenied;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteColourUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteOrganizationDenied;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteOrganizationUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\ImportFileProblem;
use Kcms\Features\Organizations\Domain\PublicApi\ListOrganizationsDenied;
use Kcms\Features\Organizations\Domain\PublicApi\ListOrganizationsUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationDenied;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationInput;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsPermission;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\PreviewImportDenied;
use Kcms\Features\Organizations\Domain\PublicApi\PreviewImportInvalid;
use Kcms\Features\Organizations\Domain\PublicApi\PreviewImportUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\SaveColourDenied;
use Kcms\Features\Organizations\Domain\PublicApi\SaveColourUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\SaveOrganizationDenied;
use Kcms\Features\Organizations\Domain\PublicApi\SaveOrganizationRefused;
use Kcms\Features\Organizations\Domain\PublicApi\SaveOrganizationUnavailable;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Organizations\Fakes\StubReferences;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17: every method is protected, and each returns
 * its denied failure for a user without the feature's permissions, before
 * it touches the database.
 *
 * @internal
 *
 * @coversNothing
 */
final class OrganizationsFacadeTest extends TestCase
{
    /** A file to import with one organization. */
    private const string IMPORT = '{"format": "kcms.organizations", "version": 1, "source": "test", "organizations": [{"key": "a", "name": "Zollern", "city": "Tübingen"}]}';

    public function testEveryMethodIsProtected(): void
    {
        $protected = [];
        foreach (new \ReflectionClass(OrganizationsFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor()) {
                self::assertSame([], $method->getAttributes(Unprotected::class), $method->getName());
                $protected[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $protected);
    }

    /**
     * @param \Closure(OrganizationsFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade([])));
        self::assertTrue($call(self::facadeFor(new Security(new NullLogger()))), 'A visitor without any permission is denied too.');
    }

    /**
     * @return iterable<string, array{\Closure(OrganizationsFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'list' => [static fn (OrganizationsFacade $facade): ?bool => ($denied = $facade->list()) instanceof ListOrganizationsDenied ? $denied->principalIsAnonymous : null];

        yield 'organization' => [static fn (OrganizationsFacade $facade): ?bool => ($denied = $facade->organization('zollern-tuebingen')) instanceof OrganizationDenied ? $denied->principalIsAnonymous : null];

        yield 'save' => [static fn (OrganizationsFacade $facade): ?bool => ($denied = $facade->save(null, self::input('active'))) instanceof SaveOrganizationDenied ? $denied->principalIsAnonymous : null];

        yield 'delete' => [static fn (OrganizationsFacade $facade): ?bool => ($denied = $facade->delete('o-1')) instanceof DeleteOrganizationDenied ? $denied->principalIsAnonymous : null];

        yield 'colours' => [static fn (OrganizationsFacade $facade): ?bool => ($denied = $facade->colours()) instanceof ColoursDenied ? $denied->principalIsAnonymous : null];

        yield 'saveColour' => [static fn (OrganizationsFacade $facade): ?bool => ($denied = $facade->saveColour(null, self::colour())) instanceof SaveColourDenied ? $denied->principalIsAnonymous : null];

        yield 'deleteColour' => [static fn (OrganizationsFacade $facade): ?bool => ($denied = $facade->deleteColour('c-1')) instanceof DeleteColourDenied ? $denied->principalIsAnonymous : null];

        yield 'previewImport' => [static fn (OrganizationsFacade $facade): ?bool => ($denied = $facade->previewImport(self::IMPORT)) instanceof PreviewImportDenied ? $denied->principalIsAnonymous : null];

        yield 'applyImport' => [static fn (OrganizationsFacade $facade): ?bool => ($denied = $facade->applyImport(self::IMPORT)) instanceof ApplyImportDenied ? $denied->principalIsAnonymous : null];
    }

    public function testTheListNeedsTheDatabaseAfterThePermission(): void
    {
        self::assertSame(ListOrganizationsUnavailable::DatabaseFailed, self::facade([OrganizationsPermission::View])->list());
    }

    public function testThePageNeedsTheDatabaseAfterThePermission(): void
    {
        self::assertSame(OrganizationUnavailable::DatabaseFailed, self::facade([OrganizationsPermission::View])->organization('zollern-tuebingen'));
    }

    public function testSavingNeedsTheDatabaseAfterThePermission(): void
    {
        self::assertSame(SaveOrganizationUnavailable::DatabaseFailed, self::facade([OrganizationsPermission::Manage])->save(null, self::input('active')));
    }

    public function testAnUnknownStatusIsRefusedBeforeTheDatabase(): void
    {
        self::assertSame(SaveOrganizationRefused::InvalidStatus, self::facade([OrganizationsPermission::Manage])->save(null, self::input('closed')));
    }

    public function testDeletingNeedsTheDatabaseAfterThePermission(): void
    {
        self::assertSame(DeleteOrganizationUnavailable::DatabaseFailed, self::facade([OrganizationsPermission::Manage])->delete('o-1'));
    }

    public function testThePaletteNeedsTheDatabaseAfterThePermission(): void
    {
        $facade = self::facade([OrganizationsPermission::View, OrganizationsPermission::Manage]);

        self::assertSame(ColoursUnavailable::DatabaseFailed, $facade->colours());
        self::assertSame(SaveColourUnavailable::DatabaseFailed, $facade->saveColour(null, self::colour()));
        self::assertSame(DeleteColourUnavailable::DatabaseFailed, $facade->deleteColour('c-1'));
    }

    public function testImportingNeedsTheDatabaseAfterThePermission(): void
    {
        $facade = self::facade([OrganizationsPermission::Manage]);

        self::assertSame(PreviewImportUnavailable::DatabaseFailed, $facade->previewImport(self::IMPORT));
        self::assertSame(ApplyImportUnavailable::DatabaseFailed, $facade->applyImport(self::IMPORT));
    }

    public function testABrokenFileIsRefusedBeforeTheDatabase(): void
    {
        $facade = self::facade([OrganizationsPermission::Manage]);

        self::assertEquals(new PreviewImportInvalid([], ImportFileProblem::NotJson), $facade->previewImport('no json'));
        self::assertEquals(new ApplyImportInvalid(['version'], ImportFileProblem::UnsupportedVersion), $facade->applyImport('{"format": "kcms.organizations", "version": 2}'));
    }

    public function testViewingDoesNotAllowChanges(): void
    {
        $facade = self::facade([OrganizationsPermission::View, OrganizationsPermission::Contacts]);

        self::assertInstanceOf(SaveOrganizationDenied::class, $facade->save(null, self::input('active')));
        self::assertInstanceOf(DeleteOrganizationDenied::class, $facade->delete('o-1'));
        self::assertInstanceOf(SaveColourDenied::class, $facade->saveColour(null, self::colour()));
        self::assertInstanceOf(DeleteColourDenied::class, $facade->deleteColour('c-1'));
        self::assertInstanceOf(PreviewImportDenied::class, $facade->previewImport(self::IMPORT));
        self::assertInstanceOf(ApplyImportDenied::class, $facade->applyImport(self::IMPORT));
    }

    private static function colour(): ColourInput
    {
        return new ColourInput('Mint', ['minze'], 'mint', false, '#98FF98');
    }

    private static function input(string $status): OrganizationInput
    {
        return new OrganizationInput(
            'Zollern',
            null,
            'KStV',
            null,
            null,
            'Tübingen',
            new ContactDetailsView(null, null, null, null, null, null),
            null,
            null,
            null,
            null,
            null,
            null,
            $status,
            null,
            null,
            null,
        );
    }

    /**
     * A facade whose database cannot be reached, for a user with the
     * permissions.
     *
     * @param list<OrganizationsPermission> $permissions
     */
    private static function facade(array $permissions): OrganizationsFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), array_map(static fn (OrganizationsPermission $permission): string => $permission->permissionName(), $permissions)));

        return self::facadeFor($security);
    }

    private static function facadeFor(Security $security): OrganizationsFacade
    {
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new OrganizationsFacade($persistence, new SystemClock(), $security, new NullLogger(), new StubReferences());
    }
}
