<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Mail;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Mail\PublicApi\DeliverMailFailure;
use Kcms\Core\Mail\PublicApi\DeliveryStep;
use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Core\Mail\PublicApi\MailHeader;
use Kcms\Core\Mail\PublicApi\MailNotDelivered;
use Kcms\Core\Mail\PublicApi\MailNotSent;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\MailSettingsStore;
use Kcms\Core\Mail\PublicApi\SenderIdentity;
use Kcms\Core\Mail\PublicApi\TemplateMail;
use Kcms\Core\Rendering\PublicApi\TextRenderer;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\MailFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\NoticeState;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingTransport;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The mailer with a transport that never sends. The send log itself is
 * covered by the integration tests; here the database is unreachable, so
 * every send also shows that a failed record never fails the send.
 *
 * @internal
 *
 * @coversNothing
 */
final class MailerTest extends TestCase
{
    private const string TEMPLATE = __DIR__.'/Fixtures/notice.latte';

    private TemporaryDirectory $temporary;

    private RecordingLogger $logger;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
        $this->logger = new RecordingLogger();
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testTheBodyIsWrappedInTheLayoutWithTheSendersName(): void
    {
        $transport = new RecordingTransport();
        $this->configure();

        self::assertNull($this->mailer($transport, 'Corps Beispiel')->send(self::mail()));

        self::assertCount(1, $transport->sent);
        [, $mail] = $transport->sent[0];
        self::assertSame("Hallo Anna,\n\ndein Konto ist bereit.\n\n-- \nCorps Beispiel\nDu erhältst diese E-Mail, weil dein Konto angelegt wurde.\n", $mail->body);
        self::assertSame(['kcms@verein.example', 'Corps Beispiel'], [$mail->senderAddress, $mail->senderName]);
        self::assertSame(['anna@verein.example', 'Anna', 'Dein Konto'], [$mail->recipient->address, $mail->recipient->name, $mail->subject]);
    }

    public function testWithoutANameTheMailHasNoDisplayNameAndTheLayoutNamesKcms(): void
    {
        $transport = new RecordingTransport();
        $this->configure();

        self::assertNull($this->mailer($transport, null)->send(self::mail()));

        [, $mail] = $transport->sent[0];
        self::assertNull($mail->senderName);
        self::assertStringContainsString("-- \nKCMS\n", $mail->body);
    }

    public function testTheGlobalHeadersArePassedToTheTransport(): void
    {
        $transport = new RecordingTransport();
        $this->configure([['name' => 'BIMI-Selector', 'value' => 'v=BIMI1; s=kcms']]);

        self::assertNull($this->mailer($transport, null)->send(self::mail()));

        [$settings, $mail] = $transport->sent[0];
        self::assertSame('smtp.verein.example', $settings->host);
        self::assertSame([['BIMI-Selector', 'v=BIMI1; s=kcms']], array_map(static fn (MailHeader $header): array => [$header->name, $header->value], $mail->headers));
    }

    public function testASendThatCannotBeRecordedIsStillSent(): void
    {
        $transport = new RecordingTransport();
        $this->configure();

        self::assertNull($this->mailer($transport, null)->send(self::mail()));

        self::assertCount(1, $transport->sent);
        self::assertSame(['Mail sent', 'Mail send not recorded'], $this->logger->messages());
    }

    public function testADeliveryFailureIsLoggedAndReturned(): void
    {
        $this->configure();

        $failure = $this->mailer(new RecordingTransport(new DeliverMailFailure(DeliveryStep::Authenticate, 535)), null)->send(self::mail());

        self::assertEquals(new MailNotDelivered(DeliveryStep::Authenticate, 535), $failure);
        self::assertSame('Mail not sent', $this->logger->records[0]['message']);
        self::assertEquals(['feature' => 'access', 'host' => 'smtp.verein.example', 'failure' => $failure], $this->logger->records[0]['context']);
    }

    public function testWithoutSettingsNoMailIsSent(): void
    {
        $transport = new RecordingTransport();
        $mailer = $this->mailer($transport, null);

        self::assertFalse($mailer->isConfigured());
        self::assertSame(MailNotSent::NotConfigured, $mailer->send(self::mail()));
        self::assertSame([], $transport->sent);
    }

    public function testUnreadableSettingsSendNoMail(): void
    {
        self::assertNull(new ConfigurationStore($this->temporary->path.'/config')->write('mail', ['host' => 'smtp.verein.example']));
        $mailer = $this->mailer(new RecordingTransport(), null);

        self::assertFalse($mailer->isConfigured());
        self::assertSame(MailNotSent::SettingsUnreadable, $mailer->send(self::mail()));
    }

    public function testATemplateThatCannotBeRenderedSendsNoMail(): void
    {
        $transport = new RecordingTransport();
        $this->configure();

        $failure = $this->mailer($transport, null)->send(new TemplateMail(MailFixtures::recipient('anna@verein.example'), 'Dein Konto', __DIR__.'/Fixtures/missing.latte', new NoticeState('Anna'), 'Grund', 'access'));

        self::assertSame(MailNotSent::RenderingFailed, $failure);
        self::assertSame([], $transport->sent);
    }

    public function testControlCharactersInTheSubjectBecomeSpaces(): void
    {
        $mail = new TemplateMail(MailFixtures::recipient('anna@verein.example'), "Willkommen bei\r\nBcc: x", self::TEMPLATE, new NoticeState('Anna'), 'Grund', 'access');

        self::assertSame('Willkommen bei Bcc: x', $mail->subject);
    }

    public function testAnInvalidFeatureNameIsABug(): void
    {
        $this->expectException(Unrecoverable::class);

        new TemplateMail(MailFixtures::recipient('anna@verein.example'), 'Dein Konto', self::TEMPLATE, new NoticeState('Anna'), 'Grund', 'Access');
    }

    public function testTheTestMailGoesToTheGivenRecipient(): void
    {
        $transport = new RecordingTransport();
        $this->configure();
        $mailer = $this->mailer($transport, 'Corps Beispiel');

        self::assertNull($mailer->send($mailer->testMail(MailFixtures::recipient('admin@verein.example', 'Admin'))));

        [, $mail] = $transport->sent[0];
        self::assertSame(['admin@verein.example', 'Testmail von Corps Beispiel'], [$mail->recipient->address, $mail->subject]);
        self::assertStringContainsString('dass Corps Beispiel E-Mails versenden kann', $mail->body);
    }

    /**
     * @param list<array{name: string, value: string}> $headers
     */
    private function configure(array $headers = []): void
    {
        self::assertInstanceOf(MailSettings::class, $this->store()->save(MailFixtures::settings(headers: $headers)));
    }

    private function mailer(RecordingTransport $transport, ?string $senderName): Mailer
    {
        $sender = new readonly class($senderName) implements SenderIdentity {
            public function __construct(private ?string $senderName) {}

            public function name(): ?string
            {
                return $this->senderName;
            }
        };

        return new Mailer(
            $this->store(),
            $transport,
            new TextRenderer($this->temporary->path.'/latte', dirname(__DIR__, 4), new NullLogger()),
            $sender,
            new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true),
            new FrozenClock(),
            $this->logger,
            90,
        );
    }

    private function store(): MailSettingsStore
    {
        return new MailSettingsStore(
            new ConfigurationStore($this->temporary->path.'/config'),
            ConfigurationFixtures::paths('/srv/kcms/code', $this->temporary->path, '1.0.0'),
            new NullLogger(),
        );
    }

    private static function mail(): TemplateMail
    {
        return new TemplateMail(
            MailFixtures::recipient('anna@verein.example', 'Anna'),
            'Dein Konto',
            self::TEMPLATE,
            new NoticeState('Anna'),
            'Du erhältst diese E-Mail, weil dein Konto angelegt wurde.',
            'access',
        );
    }
}
