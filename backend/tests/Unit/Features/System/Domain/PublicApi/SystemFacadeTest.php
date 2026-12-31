<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\System\Domain\PublicApi;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Mail\PublicApi\DeliverMailFailure;
use Kcms\Core\Mail\PublicApi\DeliveryStep;
use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Core\Mail\PublicApi\MailSettingsStore;
use Kcms\Core\Mail\PublicApi\SenderIdentity;
use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Core\Rendering\PublicApi\TextRenderer;
use Kcms\Core\Scheduler\PublicApi\Scheduler;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\System\Domain\Extensions\CallerContact;
use Kcms\Features\System\Domain\Extensions\ContactAddress;
use Kcms\Features\System\Domain\Extensions\CurrentContactFailure;
use Kcms\Features\System\Domain\PublicApi\HealthDenied;
use Kcms\Features\System\Domain\PublicApi\HealthRange;
use Kcms\Features\System\Domain\PublicApi\HealthReport;
use Kcms\Features\System\Domain\PublicApi\InfoFailure;
use Kcms\Features\System\Domain\PublicApi\MailDeliveryStep;
use Kcms\Features\System\Domain\PublicApi\MailEncryptionMode;
use Kcms\Features\System\Domain\PublicApi\MailSettingsDenied;
use Kcms\Features\System\Domain\PublicApi\MailSettingsProblem;
use Kcms\Features\System\Domain\PublicApi\MailSettingsRefused;
use Kcms\Features\System\Domain\PublicApi\MailSettingsRejected;
use Kcms\Features\System\Domain\PublicApi\MailSettingsView;
use Kcms\Features\System\Domain\PublicApi\RunDueJobsFailure;
use Kcms\Features\System\Domain\PublicApi\RunJobsDenied;
use Kcms\Features\System\Domain\PublicApi\SaveMailSettingsDenied;
use Kcms\Features\System\Domain\PublicApi\SaveWorkerLimitDenied;
use Kcms\Features\System\Domain\PublicApi\SaveWorkerLimitRefused;
use Kcms\Features\System\Domain\PublicApi\SendTestMailDenied;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;
use Kcms\Features\System\Domain\PublicApi\SystemPermission;
use Kcms\Features\System\Domain\PublicApi\TestMailNotDelivered;
use Kcms\Features\System\Domain\PublicApi\TestMailNotSent;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingTransport;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\System\Fakes\InMemoryPerformanceStore;
use Kcms\Tests\Unit\Features\System\Fakes\InMemoryRequestLog;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17 for the System feature, and its mail
 * settings with a transport that never sends.
 *
 * @internal
 *
 * @coversNothing
 */
final class SystemFacadeTest extends TestCase
{
    private TemporaryDirectory $temporary;

    private RecordingTransport $transport;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
        $this->transport = new RecordingTransport();
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(SystemFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(SystemFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call($this->facade([])));
    }

    /**
     * @return iterable<string, array{\Closure(SystemFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'runDueJobs' => [static fn (SystemFacade $facade): ?bool => ($denied = $facade->runDueJobs()) instanceof RunDueJobsFailure ? $denied->principalIsAnonymous : null];

        yield 'runJobs' => [static fn (SystemFacade $facade): ?bool => ($denied = $facade->runJobs(['core.expiry'])) instanceof RunJobsDenied ? $denied->principalIsAnonymous : null];

        yield 'info' => [static fn (SystemFacade $facade): ?bool => ($denied = $facade->info()) instanceof InfoFailure ? $denied->principalIsAnonymous : null];

        yield 'mailSettings' => [static fn (SystemFacade $facade): ?bool => ($denied = $facade->mailSettings()) instanceof MailSettingsDenied ? $denied->principalIsAnonymous : null];

        yield 'saveMailSettings' => [static fn (SystemFacade $facade): ?bool => ($denied = $facade->saveMailSettings('smtp.verein.example', 587, MailEncryptionMode::StartTls, '', null, 'kcms@verein.example', [], 50)) instanceof SaveMailSettingsDenied ? $denied->principalIsAnonymous : null];

        yield 'sendTestMail' => [static fn (SystemFacade $facade): ?bool => ($denied = $facade->sendTestMail()) instanceof SendTestMailDenied ? $denied->principalIsAnonymous : null];

        yield 'health' => [static fn (SystemFacade $facade): ?bool => ($denied = $facade->health(self::range())) instanceof HealthDenied ? $denied->principalIsAnonymous : null];

        yield 'saveWorkerLimit' => [static fn (SystemFacade $facade): ?bool => ($denied = $facade->saveWorkerLimit(4)) instanceof SaveWorkerLimitDenied ? $denied->principalIsAnonymous : null];
    }

    public function testReadingTheHealthFiguresDoesNotAllowChangingTheWorkerLimit(): void
    {
        $facade = $this->facade([SystemPermission::ReadHealth->value]);

        self::assertInstanceOf(HealthReport::class, $facade->health(self::range()));
        self::assertInstanceOf(SaveWorkerLimitDenied::class, $facade->saveWorkerLimit(4));
    }

    public function testTheWorkerLimitIsSavedReadAndRemoved(): void
    {
        $facade = $this->facade([SystemPermission::ReadHealth->value, SystemPermission::ManageHealth->value]);

        self::assertNull($facade->saveWorkerLimit(4));
        $report = $facade->health(self::range());
        self::assertInstanceOf(HealthReport::class, $report);
        self::assertSame(4, $report->workerLimit);

        self::assertNull($facade->saveWorkerLimit(null));
        $report = $facade->health(self::range());
        self::assertInstanceOf(HealthReport::class, $report);
        self::assertNull($report->workerLimit);
    }

    public function testAWorkerLimitOutsideOneToSixtyFourIsRefused(): void
    {
        $facade = $this->facade([SystemPermission::ManageHealth->value]);

        self::assertSame(SaveWorkerLimitRefused::WorkerLimitInvalid, $facade->saveWorkerLimit(0));
        self::assertSame(SaveWorkerLimitRefused::WorkerLimitInvalid, $facade->saveWorkerLimit(65));
    }

    public function testTheParallelRequestsFollowTheWorkerLimitWithoutAPermission(): void
    {
        $facade = $this->facade([]);

        self::assertSame(2, $facade->parallelRequests());
        self::assertNull($this->facade([SystemPermission::ManageHealth->value])->saveWorkerLimit(16));
        self::assertSame(4, $facade->parallelRequests());
    }

    public function testTheFileTransfersFollowTheWorkerLimitWithoutAPermission(): void
    {
        $facade = $this->facade([]);

        self::assertSame(2, $facade->fileTransfers());
        self::assertNull($this->facade([SystemPermission::ManageHealth->value])->saveWorkerLimit(16));
        self::assertSame(8, $facade->fileTransfers());
    }

    public function testAnUnreadableWorkerLimitIsLoggedAndCountsAsNone(): void
    {
        self::assertNull(new ConfigurationStore($this->temporary->path.'/config')->write('performance', ['workerLimit' => 'many']));
        $log = new RecordingLogger();

        self::assertSame(2, $this->facade([], logger: $log)->parallelRequests());
        self::assertCount(1, $log->records);
        $log = new RecordingLogger();
        self::assertSame(2, $this->facade([], logger: $log)->fileTransfers());
        self::assertCount(1, $log->records);
    }

    public function testWithoutSettingsTheDefaultsOfANewConfigurationAreShown(): void
    {
        $settings = $this->facade()->mailSettings();

        self::assertInstanceOf(MailSettingsView::class, $settings);
        self::assertFalse($settings->configured);
        self::assertSame([587, MailEncryptionMode::StartTls, false], [$settings->port, $settings->encryption, $settings->passwordSet]);
    }

    public function testUnreadableSettingsAreAFailure(): void
    {
        self::assertNull(new ConfigurationStore($this->temporary->path.'/config')->write('mail', ['host' => 'smtp.verein.example']));

        self::assertSame(MailSettingsRefused::SettingsUnreadable, $this->facade()->mailSettings());
    }

    public function testThePasswordIsNeverShownOnlyWhetherOneIsSet(): void
    {
        $facade = $this->facade();

        $saved = $facade->saveMailSettings('smtp.verein.example', 465, MailEncryptionMode::Tls, 'kcms', 's3cret', 'kcms@verein.example', [['name' => 'BIMI-Selector', 'value' => 'v=BIMI1; s=kcms']], 120);
        $kept = $facade->saveMailSettings('smtp.verein.example', 465, MailEncryptionMode::Tls, 'kcms', null, 'kcms@verein.example', [], 50);
        $cleared = $facade->saveMailSettings('smtp.verein.example', 465, MailEncryptionMode::Tls, 'kcms', '', 'kcms@verein.example', [], 50);

        self::assertInstanceOf(MailSettingsView::class, $saved);
        self::assertInstanceOf(MailSettingsView::class, $kept);
        self::assertInstanceOf(MailSettingsView::class, $cleared);
        self::assertSame([true, true, MailEncryptionMode::Tls, 120], [$saved->configured, $saved->passwordSet, $saved->encryption, $saved->batchSize]);
        self::assertTrue($kept->passwordSet);
        self::assertSame([], $kept->headers);
        self::assertStringNotContainsString('s3cret', print_r($saved, true));
        self::assertFalse($cleared->passwordSet);
    }

    /**
     * @param list<array{name: string, value: string}> $headers
     */
    #[DataProvider('refusedHeaders')]
    public function testARefusedHeaderNamesItsProblemAndPosition(array $headers, MailSettingsRejected $expected): void
    {
        self::assertEquals($expected, $this->facade()->saveMailSettings('smtp.verein.example', 587, MailEncryptionMode::StartTls, '', null, 'kcms@verein.example', $headers, 50));
    }

    /**
     * @return iterable<string, array{list<array{name: string, value: string}>, MailSettingsRejected}>
     */
    public static function refusedHeaders(): iterable
    {
        yield 'reserved' => [[['name' => 'X-One', 'value' => '1'], ['name' => 'reply-to', 'value' => 'x@verein.example']], new MailSettingsRejected(MailSettingsProblem::HeaderNameReserved, 1)];

        yield 'malformed name' => [[['name' => 'X One', 'value' => '1']], new MailSettingsRejected(MailSettingsProblem::HeaderNameInvalid, 0)];

        yield 'duplicate' => [[['name' => 'X-One', 'value' => '1'], ['name' => 'X-ONE', 'value' => '2']], new MailSettingsRejected(MailSettingsProblem::HeaderDuplicate, 1)];

        yield 'value with a line break' => [[['name' => 'X-One', 'value' => "1\r\nBcc: x@example.org"]], new MailSettingsRejected(MailSettingsProblem::HeaderValueInvalid, 0)];

        yield 'too many' => [array_map(static fn (int $number): array => ['name' => 'X-'.$number, 'value' => 'v'], range(1, 21)), new MailSettingsRejected(MailSettingsProblem::TooManyHeaders, 20)];
    }

    public function testAnInvalidSenderIsRefused(): void
    {
        self::assertEquals(
            new MailSettingsRejected(MailSettingsProblem::SenderAddressInvalid),
            $this->facade()->saveMailSettings('smtp.verein.example', 587, MailEncryptionMode::StartTls, '', null, 'no address', [], 50),
        );
    }

    public function testABatchSizeOutsideOneToFiveHundredIsRefused(): void
    {
        self::assertEquals(
            new MailSettingsRejected(MailSettingsProblem::BatchSizeInvalid),
            $this->facade()->saveMailSettings('smtp.verein.example', 587, MailEncryptionMode::StartTls, '', null, 'kcms@verein.example', [], 501),
        );
    }

    public function testTheTestMailGoesToTheCallersOwnAddress(): void
    {
        $facade = $this->facade();
        self::assertInstanceOf(MailSettingsView::class, $facade->saveMailSettings('smtp.verein.example', 587, MailEncryptionMode::StartTls, '', null, 'kcms@verein.example', [], 50));

        self::assertSame('anna@verein.example', $facade->sendTestMail());
        self::assertSame(['anna@verein.example', 'Anna'], [$this->transport->sent[0][1]->recipient->address, $this->transport->sent[0][1]->recipient->name]);
    }

    public function testWithoutSettingsTheTestMailIsUnavailable(): void
    {
        self::assertSame(TestMailNotSent::MailUnavailable, $this->facade()->sendTestMail());
    }

    public function testWithoutACallerTheTestMailFails(): void
    {
        $facade = $this->facade(caller: CurrentContactFailure::NoUser);
        self::assertInstanceOf(MailSettingsView::class, $facade->saveMailSettings('smtp.verein.example', 587, MailEncryptionMode::StartTls, '', null, 'kcms@verein.example', [], 50));

        self::assertSame(TestMailNotSent::Failed, $facade->sendTestMail());
        self::assertSame([], $this->transport->sent);
    }

    public function testAFailedTestMailNamesTheStepAndTheReplyCode(): void
    {
        $this->transport = new RecordingTransport(new DeliverMailFailure(DeliveryStep::Authenticate, 535));
        $facade = $this->facade();
        self::assertInstanceOf(MailSettingsView::class, $facade->saveMailSettings('smtp.verein.example', 587, MailEncryptionMode::StartTls, '', null, 'kcms@verein.example', [], 50));

        self::assertEquals(new TestMailNotDelivered(MailDeliveryStep::Authenticate, 535), $facade->sendTestMail());
    }

    /**
     * @param list<string> $permissions
     */
    private function facade(array $permissions = [SystemPermission::ManageMail->value], ContactAddress|CurrentContactFailure $caller = new ContactAddress('anna@verein.example', 'Anna'), LoggerInterface $logger = new NullLogger()): SystemFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
        $paths = ConfigurationFixtures::paths('/srv/kcms/code', $this->temporary->path, '1.0.0');
        $sender = new readonly class implements SenderIdentity {
            public function name(): ?string
            {
                return null;
            }
        };
        $settings = new MailSettingsStore(new ConfigurationStore($paths->configDirectory()), $paths, new NullLogger());

        return new SystemFacade(
            new Scheduler($persistence, new FrozenClock(), new NullLogger(), $paths),
            $security,
            $paths,
            $settings,
            new Mailer(
                $settings,
                $this->transport,
                new TextRenderer($this->temporary->path.'/latte', dirname(__DIR__, 6).'/src', new NullLogger()),
                $sender,
                $persistence,
                new FrozenClock(),
                new NullLogger(),
                90,
            ),
            new readonly class($caller) implements CallerContact {
                public function __construct(private ContactAddress|CurrentContactFailure $caller) {}

                public function current(): ContactAddress|CurrentContactFailure
                {
                    return $this->caller;
                }
            },
            $logger,
            new InMemoryPerformanceStore(),
            new InMemoryRequestLog(),
            new ConfigurationStore($paths->configDirectory()),
            static fn (string $operation): Budget => Budget::default(),
            static fn (): bool => false,
        );
    }

    private static function range(): HealthRange
    {
        $range = HealthRange::of('2026-12-22T00:00:00Z', '2026-12-23T00:00:00Z');
        self::assertInstanceOf(HealthRange::class, $range);

        return $range;
    }
}
