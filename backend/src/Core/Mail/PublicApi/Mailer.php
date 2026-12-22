<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Mail\Internal\LayoutState;
use Kcms\Core\Mail\Internal\SendLog;
use Kcms\Core\Mail\Internal\TestMailState;
use Kcms\Core\Rendering\PublicApi\RenderFailure;
use Kcms\Core\Rendering\PublicApi\TextRenderer;
use Psr\Log\LoggerInterface;

/**
 * Sends the installation's plain text mail over SMTP (ADR 031). Every
 * mail is rendered from its template, wrapped in the shared layout, sent
 * from the configured address with the association's name, carries the
 * global headers, and is recorded in the send log. Sending is
 * synchronous; there is no queue.
 */
final readonly class Mailer
{
    /** The send log, an expiring table (ADR 033) that App/Composition declares. */
    public const string SEND_LOG_TABLE = SendLog::TABLE;

    /** The name in mails while the association has none. */
    public const string DEFAULT_SENDER_NAME = 'KCMS';

    private const string LAYOUT = __DIR__.'/../Internal/layout.latte';

    private const string TEST_MAIL = __DIR__.'/../Internal/test-mail.latte';

    private const string TEST_FEATURE = 'mail';

    private SendLog $sendLog;

    /**
     * @param int $retentionDays how long the send log keeps its entries: the log retention (ADR 035)
     */
    public function __construct(
        private MailSettingsStore $settings,
        private Transport $transport,
        private TextRenderer $renderer,
        private SenderIdentity $sender,
        Persistence $persistence,
        Clock $clock,
        private LoggerInterface $logger,
        int $retentionDays,
    ) {
        $this->sendLog = new SendLog($persistence, $clock, $logger, $retentionDays);
    }

    /**
     * The mailer of the installation, which sends over SMTP.
     */
    public static function forInstallation(
        MailSettingsStore $settings,
        TextRenderer $renderer,
        SenderIdentity $sender,
        Persistence $persistence,
        Clock $clock,
        LoggerInterface $logger,
        int $retentionDays,
    ): self {
        return new self($settings, new SmtpTransport($logger), $renderer, $sender, $persistence, $clock, $logger, $retentionDays);
    }

    /**
     * Whether a mail server is configured, so mail can be sent. Settings
     * that cannot be read count as none; the log says why.
     */
    public function isConfigured(): bool
    {
        $lookup = $this->settings->read();
        if ($lookup instanceof ReadMailSettingsFailure) {
            $this->logger->error('Mail settings unreadable', ['failure' => $lookup]);

            return false;
        }

        return null !== $lookup->settings;
    }

    /**
     * Renders and sends a system mail.
     */
    #[\NoDiscard]
    public function send(TemplateMail $mail): ?SendMailFailure
    {
        $lookup = $this->settings->read();
        if ($lookup instanceof ReadMailSettingsFailure) {
            $this->logger->error('Mail not sent', ['feature' => $mail->feature, 'failure' => $lookup]);

            return MailNotSent::SettingsUnreadable;
        }
        $settings = $lookup->settings;
        if (null === $settings) {
            return MailNotSent::NotConfigured;
        }
        $senderName = $this->sender->name();
        $body = $this->renderer->render($mail->template, $mail->state);
        $text = $body instanceof RenderFailure ? $body : $this->renderer->render(self::LAYOUT, new LayoutState($body, $senderName ?? self::DEFAULT_SENDER_NAME, $mail->reason));
        if ($text instanceof RenderFailure) {
            return MailNotSent::RenderingFailed;
        }

        $failure = $this->transport->deliver($settings, new OutgoingMail($settings->senderAddress, $senderName, $mail->recipient, $mail->subject, $text, $settings->headers));
        if ($failure instanceof DeliverMailFailure) {
            $notDelivered = new MailNotDelivered($failure->step, $failure->smtpCode);
            $this->logger->warning('Mail not sent', ['feature' => $mail->feature, 'host' => $settings->host, 'failure' => $notDelivered]);
            $this->sendLog->record($mail->feature, $mail->subject, [$mail->recipient->address], SendLog::FAILED, self::describe($notDelivered));

            return $notDelivered;
        }
        $this->logger->info('Mail sent', ['feature' => $mail->feature]);
        $this->sendLog->record($mail->feature, $mail->subject, [$mail->recipient->address], SendLog::SENT);

        return null;
    }

    /**
     * The name the mails are sent under, for subjects and texts: the
     * association's name, or KCMS while it has none.
     */
    public function senderName(): string
    {
        return $this->sender->name() ?? self::DEFAULT_SENDER_NAME;
    }

    /**
     * A short mail that checks the settings, to send with send().
     */
    public function testMail(Recipient $recipient): TemplateMail
    {
        $senderName = $this->senderName();

        return new TemplateMail(
            $recipient,
            'Testmail von '.$senderName,
            self::TEST_MAIL,
            new TestMailState($senderName),
            'Du erhältst diese E-Mail, weil du in der Konfiguration eine Testmail angefordert hast.',
            self::TEST_FEATURE,
        );
    }

    /**
     * The failure for the send log, such as "Authenticate (SMTP 535)".
     */
    private static function describe(MailNotDelivered $failure): string
    {
        return null === $failure->smtpCode ? $failure->step->name : sprintf('%s (SMTP %d)', $failure->step->name, $failure->smtpCode);
    }
}
