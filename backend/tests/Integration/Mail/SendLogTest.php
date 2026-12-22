<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Mail;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Mail\PublicApi\DeliverMailFailure;
use Kcms\Core\Mail\PublicApi\DeliveryStep;
use Kcms\Core\Mail\PublicApi\Mailer;
use Kcms\Core\Mail\PublicApi\MailNotDelivered;
use Kcms\Core\Mail\PublicApi\MailSettings;
use Kcms\Core\Mail\PublicApi\MailSettingsStore;
use Kcms\Core\Mail\PublicApi\SenderIdentity;
use Kcms\Core\Rendering\PublicApi\TextRenderer;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\MailFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingTransport;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Psr\Log\NullLogger;

/**
 * The send log of the core Mail module (ADR 031) in the database, with a
 * transport that never sends.
 *
 * @internal
 *
 * @coversNothing
 */
final class SendLogTest extends DatabaseTestCase
{
    private TemporaryDirectory $data;

    private int $lastId = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $lastId = $this->persistence->connection()->fetchOne('SELECT MAX(id) FROM '.Mailer::SEND_LOG_TABLE);
        $this->lastId = is_numeric($lastId) ? (int) $lastId : 0;
        $this->data = new TemporaryDirectory();
    }

    protected function tearDown(): void
    {
        $this->persistence->connection()->executeStatement('DELETE FROM '.Mailer::SEND_LOG_TABLE.' WHERE id > ?', [$this->lastId]);
        $this->data->remove();
        parent::tearDown();
    }

    public function testASentMailIsRecordedWithoutItsBody(): void
    {
        $mailer = $this->mailer(new RecordingTransport());

        self::assertNull($mailer->send($mailer->testMail(MailFixtures::recipient('anna@verein.example', 'Anna'))));

        self::assertSame([[
            'sent_at' => '2026-12-21 12:00:00',
            'feature' => 'mail',
            'subject' => 'Testmail von KCMS',
            'recipients' => '["anna@verein.example"]',
            'outcome' => 'sent',
            'error' => null,
            'expires_at' => '2027-03-21 12:00:00',
        ]], $this->rows());
    }

    public function testAFailedMailIsRecordedWithTheFailedStep(): void
    {
        $mailer = $this->mailer(new RecordingTransport(new DeliverMailFailure(DeliveryStep::Authenticate, 535)));

        self::assertInstanceOf(MailNotDelivered::class, $mailer->send($mailer->testMail(MailFixtures::recipient('anna@verein.example'))));

        $rows = $this->rows();
        self::assertSame(['failed', 'Authenticate (SMTP 535)'], [$rows[0]['outcome'] ?? null, $rows[0]['error'] ?? null]);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function rows(): array
    {
        return $this->persistence->connection()->fetchAllAssociative(
            'SELECT sent_at, feature, subject, recipients, outcome, error, expires_at FROM '.Mailer::SEND_LOG_TABLE.' WHERE id > ? ORDER BY id',
            [$this->lastId],
        );
    }

    private function mailer(RecordingTransport $transport): Mailer
    {
        $paths = ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->data->path, '1.0.0');
        $store = new MailSettingsStore(new ConfigurationStore($paths->configDirectory()), $paths, new NullLogger());
        self::assertInstanceOf(MailSettings::class, $store->save(MailFixtures::settings('', username: '')));

        return new Mailer(
            $store,
            $transport,
            new TextRenderer($this->data->path.'/latte', $paths->backendDirectory().'/src', new NullLogger()),
            new readonly class implements SenderIdentity {
                public function name(): ?string
                {
                    return null;
                }
            },
            $this->persistence,
            new FrozenClock(),
            new NullLogger(),
            90,
        );
    }
}
