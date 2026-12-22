<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\DataAccess\Mail;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Mail\PublicApi\DeliverMailFailure;
use Kcms\Core\Mail\PublicApi\DeliveryStep;
use Kcms\Core\Mail\PublicApi\OutgoingMail;
use Kcms\Features\Access\DataAccess\Mail\SmtpPasswordLinkMailer;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\ActivationFailure;
use Kcms\Features\Access\Domain\Ports\AdminNoticeFailure;
use Kcms\Features\Access\Domain\Ports\CheckAvailabilityFailure;
use Kcms\Features\Access\Domain\Ports\ResetFailure;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\MailFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingTransport;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The mails of password links, rendered from their templates and sent
 * to a transport that keeps them.
 *
 * @internal
 *
 * @coversNothing
 */
final class SmtpPasswordLinkMailerTest extends TestCase
{
    private const string URL = 'https://verein.example/app/password#AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

    private TemporaryDirectory $temporary;

    private InstallationPaths $paths;

    private RecordingTransport $transport;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
        $this->paths = ConfigurationFixtures::paths('/srv/kcms/code', $this->temporary->path, '1.0.0');
        $this->transport = new RecordingTransport();
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testTheActivationMailCarriesTheLinkItsExpiryInBerlinTimeAndTheForgotPage(): void
    {
        $this->configure();

        self::assertNull($this->mailer()->activation(self::ben(), self::URL, new \DateTimeImmutable('2026-12-29 13:30:00', new \DateTimeZone('UTC'))));

        $mail = $this->sent();
        self::assertSame('Dein Konto bei Corps Beispiel', $mail->subject);
        self::assertSame(['ben@verein.example', 'Ben Berg'], [$mail->recipient->address, $mail->recipient->name]);
        self::assertSame(
            "Hallo Ben Berg,\n\n"
            ."dein Konto wurde angelegt. Lege über diesen Link dein Passwort fest:\n\n"
            .self::URL."\n\n"
            ."Der Link gilt bis zum 29.12.2026 um 14:30 Uhr und lässt sich nur einmal verwenden. Danach meldest du dich mit dieser E-Mail-Adresse an: ben@verein.example\n\n"
            ."Ist der Link abgelaufen, kannst du unter https://verein.example/app/password/forgot einen neuen anfordern.\n\n"
            ."-- \nCorps Beispiel\nDu erhältst diese E-Mail, weil für dich ein Konto angelegt wurde.\n",
            $mail->body,
        );
    }

    public function testTheResetMailCarriesTheLinkAndSaysThePasswordStaysUnchanged(): void
    {
        $this->configure();

        // Summer time: 12:00 UTC is 14:00 in Berlin.
        self::assertNull($this->mailer()->reset(self::ben(), self::URL, new \DateTimeImmutable('2026-07-01 12:00:00', new \DateTimeZone('UTC'))));

        $mail = $this->sent();
        self::assertSame('Passwort zurücksetzen', $mail->subject);
        self::assertSame(
            "Hallo Ben Berg,\n\n"
            ."lege über diesen Link ein neues Passwort fest:\n\n"
            .self::URL."\n\n"
            ."Der Link gilt bis zum 01.07.2026 um 14:00 Uhr und lässt sich nur einmal verwenden.\n\n"
            ."Falls du das nicht angefordert hast, ignoriere diese Mail. Dein Passwort bleibt unverändert.\n\n"
            ."-- \nCorps Beispiel\nDu erhältst diese E-Mail, weil für dein Konto ein Link zum Zurücksetzen des Passworts erstellt wurde.\n",
            $mail->body,
        );
    }

    public function testTheNoticeNamesTheIssuerAndCarriesNoLink(): void
    {
        $this->configure();

        self::assertNull($this->mailer()->adminNotice(self::ben(), 'Anna Alt', new \DateTimeImmutable('2026-12-22 09:15:00', new \DateTimeZone('UTC'))));

        $mail = $this->sent();
        self::assertSame('Ein Link für dein Konto wurde erstellt', $mail->subject);
        self::assertSame(
            "Hallo Ben Berg,\n\n"
            ."Anna Alt hat am 22.12.2026 um 10:15 Uhr einen Link zum Zurücksetzen deines Passworts erstellt. Dein bisheriges Passwort gilt weiter, bis der Link verwendet wird.\n\n"
            ."Falls du das nicht erwartet hast, wende dich an einen Administrator der Verbindung.\n\n"
            ."-- \nCorps Beispiel\nDu erhältst diese E-Mail, weil für dein Konto ein Link zum Zurücksetzen des Passworts erstellt wurde.\n",
            $mail->body,
        );
        self::assertStringNotContainsString('http', $mail->body);
    }

    public function testLinksCanBeMailedOnlyWithAMailServerAndAMainAddress(): void
    {
        self::assertSame(CheckAvailabilityFailure::MailNotConfigured, $this->mailer()->checkAvailability());

        MailFixtures::configure($this->paths);
        self::assertSame(CheckAvailabilityFailure::MainAddressMissing, $this->mailer()->checkAvailability());

        $this->writeOrigins();
        self::assertNull($this->mailer()->checkAvailability());
    }

    public function testWithoutAMainAddressNoLinkIsMailed(): void
    {
        MailFixtures::configure($this->paths);
        $expiresAt = new \DateTimeImmutable('2026-12-29 13:30:00', new \DateTimeZone('UTC'));

        self::assertSame(ActivationFailure::MainAddressMissing, $this->mailer()->activation(self::ben(), '/app/password#token', $expiresAt));
        self::assertSame(ResetFailure::MainAddressMissing, $this->mailer()->reset(self::ben(), '/app/password#token', $expiresAt));
        self::assertNull($this->mailer()->adminNotice(self::ben(), 'Anna Alt', $expiresAt), 'The notice carries no link.');
        self::assertCount(1, $this->transport->sent);
    }

    public function testWithoutAMailServerNothingIsSent(): void
    {
        $this->writeOrigins();
        $expiresAt = new \DateTimeImmutable('2026-12-29 13:30:00', new \DateTimeZone('UTC'));

        self::assertSame(ActivationFailure::MailNotConfigured, $this->mailer()->activation(self::ben(), self::URL, $expiresAt));
        self::assertSame(AdminNoticeFailure::MailNotConfigured, $this->mailer()->adminNotice(self::ben(), 'Anna Alt', $expiresAt));
        self::assertSame([], $this->transport->sent);
    }

    public function testARefusedMailIsNotDelivered(): void
    {
        $this->configure();
        $this->transport = new RecordingTransport(new DeliverMailFailure(DeliveryStep::Recipient, 550));

        self::assertSame(ResetFailure::NotDelivered, $this->mailer()->reset(self::ben(), self::URL, new \DateTimeImmutable('2026-12-29 13:30:00', new \DateTimeZone('UTC'))));
    }

    private function configure(): void
    {
        MailFixtures::configure($this->paths);
        $this->writeOrigins();
    }

    private function writeOrigins(): void
    {
        self::assertNull(new ConfigurationStore($this->paths->configDirectory())->write('instance', ['origins' => ['https://verein.example/', 'https://www.verein.example']]));
    }

    private function mailer(): SmtpPasswordLinkMailer
    {
        return new SmtpPasswordLinkMailer(
            MailFixtures::mailer($this->paths, $this->transport, 'Corps Beispiel'),
            new InstallationConfiguration($this->paths, new ConfigurationStore($this->paths->configDirectory())),
            new NullLogger(),
        );
    }

    private function sent(): OutgoingMail
    {
        self::assertCount(1, $this->transport->sent);

        return $this->transport->sent[0][1];
    }

    private static function ben(): User
    {
        return new User('u-1', 'ben@verein.example', 'Ben Berg', null, null, null, new \DateTimeImmutable('2026-12-01 12:00:00', new \DateTimeZone('UTC')));
    }
}
