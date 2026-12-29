<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Association\Domain\Internal;

use Kcms\Features\Association\Domain\Internal\AssociationService;
use Kcms\Features\Association\Domain\Internal\RemoveFaviconFailure;
use Kcms\Features\Association\Domain\Internal\SaveFaviconFailure;
use Kcms\Features\Association\Domain\Internal\SaveRefused;
use Kcms\Features\Association\Domain\Internal\SettingsFailure;
use Kcms\Features\Association\Domain\Internal\SettingsRejected;
use Kcms\Features\Association\Domain\Model\Association;
use Kcms\Features\Association\Domain\Model\AssociationName;
use Kcms\Features\Association\Domain\Model\SettingsProblem;
use Kcms\Features\Association\Domain\Model\Theme;
use Kcms\Features\Association\Domain\Ports\DeleteFaviconFailure;
use Kcms\Features\Association\Domain\Ports\WriteFaviconFailure;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Association\Fakes\InMemoryAssociation;
use Kcms\Tests\Unit\Features\Association\Fakes\InMemoryFavicon;
use Kcms\Tests\Unit\Features\Association\Fakes\InMemoryInstanceAddresses;
use Kcms\Tests\Unit\Features\Association\Fakes\InMemoryTheme;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The rules for the name, the addresses, and the colour theme of the
 * association, and its favicon among the settings.
 *
 * @internal
 *
 * @coversNothing
 */
final class AssociationServiceTest extends TestCase
{
    private const string ORIGIN = 'https://verein.example';

    private InMemoryAssociation $association;

    private InMemoryInstanceAddresses $addresses;

    private InMemoryFavicon $favicon;

    private InMemoryTheme $theme;

    private RecordingLogger $logger;

    private AssociationService $service;

    protected function setUp(): void
    {
        $this->association = new InMemoryAssociation();
        $this->addresses = new InMemoryInstanceAddresses();
        $this->favicon = new InMemoryFavicon();
        $this->theme = new InMemoryTheme();
        $this->logger = new RecordingLogger();
        $this->service = new AssociationService($this->association, $this->addresses, $this->favicon, $this->theme, new FrozenClock(), $this->logger);
    }

    public function testWithoutAnythingStoredThereIsNoNameAndNoAddress(): void
    {
        $settings = $this->service->settings();

        self::assertInstanceOf(Association::class, $settings);
        self::assertNull($settings->name);
        self::assertSame([], $settings->addresses);
        self::assertNull($settings->faviconVersion);
        self::assertSame(Theme::Violet, $settings->theme);
    }

    public function testTheSettingsNameTheFavicon(): void
    {
        $this->favicon->stored = 'v1';

        self::assertEquals(new Association(null, [], 'v1', Theme::Violet), $this->service->settings());
        self::assertSame('v1', $this->save('Corps Beispiel', [], self::ORIGIN)->faviconVersion);
    }

    public function testASavedFaviconIsAmongTheSettings(): void
    {
        $this->association->storedName = 'Corps Beispiel';
        $this->addresses->stored = [self::ORIGIN];
        $this->favicon->stored = 'v1';

        self::assertEquals(new Association('Corps Beispiel', [self::ORIGIN], 'v2', Theme::Violet), $this->service->saveFavicon('v2'));
        self::assertSame('v2', $this->favicon->stored);
    }

    #[DataProvider('refusedFavicons')]
    public function testARefusedFaviconSaysWhy(WriteFaviconFailure $refused, SaveFaviconFailure $expected): void
    {
        $this->favicon->writeFails = $refused;

        self::assertSame($expected, $this->service->saveFavicon('v2'));
    }

    /**
     * @return iterable<string, array{WriteFaviconFailure, SaveFaviconFailure}>
     */
    public static function refusedFavicons(): iterable
    {
        yield 'no PNG' => [WriteFaviconFailure::NotPng, SaveFaviconFailure::NotPng];

        yield 'not square' => [WriteFaviconFailure::NotSquare, SaveFaviconFailure::NotSquare];

        yield 'too many pixels' => [WriteFaviconFailure::TooManyPixels, SaveFaviconFailure::TooManyPixels];

        yield 'too many bytes' => [WriteFaviconFailure::TooManyBytes, SaveFaviconFailure::TooManyBytes];

        yield 'storage' => [WriteFaviconFailure::StorageFailed, SaveFaviconFailure::StorageFailed];
    }

    public function testNoFaviconIsWrittenWhileTheSettingsCannotBeRead(): void
    {
        $this->association->databaseFails = true;
        self::assertSame(SaveFaviconFailure::DatabaseFailed, $this->service->saveFavicon('v2'));
        $this->association->databaseFails = false;
        $this->addresses->configurationFails = true;
        self::assertSame(SaveFaviconFailure::ConfigurationFailed, $this->service->saveFavicon('v2'));

        self::assertNull($this->favicon->stored);
    }

    public function testARemovedFaviconIsNoLongerAmongTheSettings(): void
    {
        $this->association->storedName = 'Corps Beispiel';
        $this->addresses->stored = [self::ORIGIN];
        $this->favicon->stored = 'v1';
        $without = new Association('Corps Beispiel', [self::ORIGIN], null, Theme::Violet);

        self::assertEquals($without, $this->service->removeFavicon());
        self::assertNull($this->favicon->stored);
        self::assertEquals($without, $this->service->removeFavicon());
    }

    public function testAFaviconThatCannotBeRemovedIsAFailure(): void
    {
        $this->favicon->stored = 'v1';
        $this->favicon->deleteFails = DeleteFaviconFailure::StorageFailed;

        self::assertSame(RemoveFaviconFailure::StorageFailed, $this->service->removeFavicon());
    }

    public function testNoFaviconIsRemovedWhileTheSettingsCannotBeRead(): void
    {
        $this->favicon->stored = 'v1';
        $this->association->databaseFails = true;
        self::assertSame(RemoveFaviconFailure::DatabaseFailed, $this->service->removeFavicon());
        $this->association->databaseFails = false;
        $this->addresses->configurationFails = true;
        self::assertSame(RemoveFaviconFailure::ConfigurationFailed, $this->service->removeFavicon());

        self::assertSame('v1', $this->favicon->stored);
    }

    public function testAnUnreadableFaviconIsAFailure(): void
    {
        $this->favicon->storageFails = true;

        self::assertSame(SettingsFailure::StorageFailed, $this->service->settings());
        self::assertSame(SaveRefused::StorageFailed, $this->service->save('Corps Beispiel', [], Theme::Violet, self::ORIGIN));
        self::assertSame(0, $this->association->saves);
    }

    public function testTheThemeIsStoredWhenItChanges(): void
    {
        self::assertSame(Theme::Green, $this->save(null, [], self::ORIGIN, Theme::Green)->theme);
        self::assertSame(Theme::Green, $this->save(null, [], self::ORIGIN, Theme::Green)->theme);

        self::assertSame(Theme::Green, $this->service->theme());
        self::assertSame(1, $this->theme->replacements);
        self::assertSame(['Colour theme changed'], $this->logger->messages());
        self::assertSame(['theme' => 'green'], $this->logger->records[0]['context']);
    }

    public function testAThemeThatCannotBeReadIsVioletForPagesAndAFailureForTheSettings(): void
    {
        $this->theme->stored = Theme::Green;
        $this->theme->configurationFails = true;

        self::assertSame(Theme::Violet, $this->service->theme());
        self::assertSame(SettingsFailure::ConfigurationFailed, $this->service->settings());
        self::assertSame(SaveRefused::ConfigurationFailed, $this->service->save(null, [], Theme::Green, self::ORIGIN));
    }

    public function testTheNameIsTrimmed(): void
    {
        $saved = $this->save('  Corps Beispiel ', [], self::ORIGIN);

        self::assertSame('Corps Beispiel', $saved->name);
        self::assertEquals(new AssociationName('Corps Beispiel'), $this->service->name());
        self::assertEquals(new \DateTimeImmutable('2026-12-21 12:00:00', new \DateTimeZone('UTC')), $this->association->updatedAt);
    }

    public function testAnEmptyNameRemovesIt(): void
    {
        $this->association->storedName = 'Corps Beispiel';

        self::assertNull($this->save('  ', [], self::ORIGIN)->name);
        self::assertNull($this->association->storedName);
        self::assertNull($this->save(null, [], self::ORIGIN)->name);
    }

    public function testANameHasAtMostOneHundredCharacters(): void
    {
        self::assertSame(str_repeat('ä', 100), $this->save(str_repeat('ä', 100), [], self::ORIGIN)->name);

        $this->assertRejected(SettingsProblem::NameTooLong, str_repeat('ä', 101), []);
    }

    public function testANameIsOneLine(): void
    {
        $this->assertRejected(SettingsProblem::NameNotOneLine, "Corps\nBeispiel", []);
    }

    public function testAnUnchangedSaveChangesNothing(): void
    {
        $this->save('Corps Beispiel', [self::ORIGIN], self::ORIGIN);
        $this->save('Corps Beispiel', [self::ORIGIN], self::ORIGIN);

        self::assertSame([1, 1], [$this->association->saves, $this->addresses->replacements]);
    }

    public function testChangesAreLoggedWithTheNewValues(): void
    {
        $this->save('Corps Beispiel', [self::ORIGIN, 'http://localhost:5173'], self::ORIGIN);

        self::assertSame(['Association name changed', 'Instance addresses changed'], $this->logger->messages());
        self::assertSame(['name' => 'Corps Beispiel'], $this->logger->records[0]['context']);
        self::assertSame(['addresses' => 'https://verein.example http://localhost:5173'], $this->logger->records[1]['context']);
    }

    public function testAddressesAreStoredNormalized(): void
    {
        $saved = $this->save(null, ['HTTPS://Verein.Example:443/', 'http://LOCALHOST:5173'], self::ORIGIN);

        self::assertSame(['https://verein.example', 'http://localhost:5173'], $saved->addresses);
        self::assertSame($saved->addresses, $this->addresses->stored);
    }

    public function testAnEmptyListAcceptsEveryRequestOriginAgain(): void
    {
        $this->addresses->stored = [self::ORIGIN];

        self::assertSame([], $this->save(null, [], 'https://other.example')->addresses);
        self::assertSame([], $this->addresses->stored);
    }

    /**
     * @param list<string> $addresses
     */
    #[DataProvider('refusedAddresses')]
    public function testInvalidAddressesAreRefusedAtTheirPosition(SettingsRejected $expected, array $addresses): void
    {
        $this->addresses->stored = [self::ORIGIN];

        self::assertEquals($expected, $this->service->save(null, $addresses, Theme::Violet, self::ORIGIN));
        self::assertSame([self::ORIGIN], $this->addresses->stored);
    }

    /**
     * @return iterable<string, array{SettingsRejected, list<string>}>
     */
    public static function refusedAddresses(): iterable
    {
        yield 'with a path' => [new SettingsRejected(SettingsProblem::AddressInvalid, 1), [self::ORIGIN, 'https://verein.example/app']];

        yield 'no origin' => [new SettingsRejected(SettingsProblem::AddressInvalid, 0), ['verein.example']];

        yield 'other scheme' => [new SettingsRejected(SettingsProblem::AddressInvalid, 1), [self::ORIGIN, 'ftp://verein.example']];

        yield 'duplicate after normalizing' => [new SettingsRejected(SettingsProblem::AddressDuplicate, 1), [self::ORIGIN, 'HTTPS://verein.example:443']];

        yield 'main address without https' => [new SettingsRejected(SettingsProblem::MainAddressInsecure, 0), ['http://verein.example', self::ORIGIN]];

        yield 'too many' => [new SettingsRejected(SettingsProblem::TooManyAddresses), array_map(static fn (int $number): string => "https://host{$number}.verein.example", range(1, 11))];
    }

    public function testFurtherAddressesMayUseHttp(): void
    {
        self::assertSame([self::ORIGIN, 'http://verein.example'], $this->save(null, [self::ORIGIN, 'http://verein.example'], self::ORIGIN)->addresses);
    }

    #[DataProvider('localAddresses')]
    public function testOnTheLocalMachineTheMainAddressMayUseHttp(string $address): void
    {
        self::assertSame([$address], $this->save(null, [$address], $address)->addresses);
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function localAddresses(): iterable
    {
        yield 'localhost' => ['http://localhost:5173'];

        yield 'IPv4 loopback' => ['http://127.0.0.1:8080'];

        yield 'IPv6 loopback' => ['http://[::1]'];
    }

    public function testAListWithoutTheOriginOfTheSavingRequestIsRefused(): void
    {
        $this->addresses->stored = [self::ORIGIN];

        $this->assertRejected(SettingsProblem::RequestOriginMissing, null, ['https://new.verein.example'], self::ORIGIN);
        self::assertSame([self::ORIGIN], $this->addresses->stored);
    }

    public function testTheOriginOfTheSavingRequestIsComparedNormalized(): void
    {
        self::assertSame([self::ORIGIN], $this->save(null, [self::ORIGIN], 'HTTPS://VEREIN.example:443')->addresses);
    }

    public function testAMissingRequestOriginRefusesEveryList(): void
    {
        $this->assertRejected(SettingsProblem::RequestOriginMissing, null, [self::ORIGIN], '');
    }

    public function testNothingIsStoredWhenAnAddressIsRefused(): void
    {
        $this->assertRejected(SettingsProblem::AddressInvalid, 'Corps Beispiel', [self::ORIGIN, 'nonsense']);

        self::assertNull($this->association->storedName);
    }

    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        $this->association->databaseFails = true;

        self::assertSame(SettingsFailure::DatabaseFailed, $this->service->settings());
        self::assertSame(SaveRefused::DatabaseFailed, $this->service->save('Corps Beispiel', [], Theme::Violet, self::ORIGIN));
    }

    public function testAnUnusableConfigurationIsAFailure(): void
    {
        $this->addresses->configurationFails = true;

        self::assertSame(SettingsFailure::ConfigurationFailed, $this->service->settings());
        self::assertSame(SaveRefused::ConfigurationFailed, $this->service->save('Corps Beispiel', [self::ORIGIN], Theme::Violet, self::ORIGIN));
        self::assertNull($this->association->storedName);
    }

    /**
     * @param list<string> $addresses
     */
    private function save(?string $name, array $addresses, string $requestOrigin, Theme $theme = Theme::Violet): Association
    {
        $saved = $this->service->save($name, $addresses, $theme, $requestOrigin);
        self::assertInstanceOf(Association::class, $saved);

        return $saved;
    }

    /**
     * @param list<string> $addresses
     */
    private function assertRejected(SettingsProblem $problem, ?string $name, array $addresses, string $requestOrigin = self::ORIGIN): void
    {
        $rejected = $this->service->save($name, $addresses, Theme::Violet, $requestOrigin);

        self::assertInstanceOf(SettingsRejected::class, $rejected);
        self::assertSame($problem, $rejected->problem);
    }
}
