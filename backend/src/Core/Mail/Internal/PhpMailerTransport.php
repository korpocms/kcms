<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\Internal;

use PHPMailer\PHPMailer\Exception as PhpMailerException;
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;
use Psr\Log\LoggerInterface;

/**
 * Sends mail over SMTP with PHPMailer (ADR 031), the only code that uses
 * it (ARCH-12). One connection per mail, or per message to many
 * recipients with all its batches; mail is sent during the request, so
 * the timeouts are short. Debug output is off and never echoed, and
 * headers are set only through PHPMailer's API.
 *
 * A failure names the step that failed and the server's reply code; the
 * server's explanation goes only to the log (ADR 037).
 */
final readonly class PhpMailerTransport
{
    /** Seconds to connect and to wait for each answer of the server. */
    private const int TIMEOUT_SECONDS = 15;

    /** PHPMailer's messages, by their translation key, for the steps of sending. */
    private const array SEND_STEPS = [
        'from_failed' => SmtpStep::Sender,
        'recipients_failed' => SmtpStep::Recipient,
        'data_not_accepted' => SmtpStep::Message,
    ];

    public function __construct(private LoggerInterface $logger) {}

    #[\NoDiscard]
    public function send(SmtpServer $server, SmtpMessage $message): ?SendSmtpFailure
    {
        $mailer = new PHPMailer(true);

        try {
            return $this->prepare($mailer, $server, $message) ?? $this->connect($mailer) ?? $this->transmit($mailer);
        } finally {
            $mailer->smtpClose();
        }
    }

    /**
     * Sends the batches one after another over one connection and stops
     * at the first that fails.
     */
    #[\NoDiscard]
    public function sendBulk(SmtpServer $server, SmtpBulkMessage $message): SmtpBulkDelivery
    {
        $mailer = new PHPMailer(true);

        try {
            $failure = $this->prepareBulk($mailer, $server, $message) ?? $this->connect($mailer);
            if (null !== $failure) {
                return new SmtpBulkDelivery(0, $failure);
            }
            // Keeps the connection open between the batches.
            $mailer->SMTPKeepAlive = true;
            foreach ($message->batches as $index => $batch) {
                $failure = $this->address($mailer, $batch) ?? $this->transmit($mailer);
                if (null !== $failure) {
                    return new SmtpBulkDelivery($index, $failure);
                }
            }

            return new SmtpBulkDelivery(count($message->batches), null);
        } finally {
            $mailer->smtpClose();
        }
    }

    #[\NoDiscard]
    private function prepare(PHPMailer $mailer, SmtpServer $server, SmtpMessage $message): ?SendSmtpFailure
    {
        try {
            self::configure($mailer, $server);
            $mailer->setFrom($message->fromAddress, $message->fromName);
            $mailer->addAddress($message->toAddress, $message->toName);
            if ('' !== $message->replyToAddress) {
                $mailer->addReplyTo($message->replyToAddress, $message->replyToName);
            }
            $mailer->Subject = $message->subject;
            $mailer->Body = $message->body;
            foreach ($message->headers as [$name, $value]) {
                $mailer->addCustomHeader($name, $value);
            }
        } catch (PhpMailerException $error) {
            return $this->failed($mailer, SmtpStep::Other, $error);
        }

        return null;
    }

    /**
     * Everything but the recipients, which address() sets per batch.
     * Without a To header PHPMailer writes "undisclosed-recipients:;".
     */
    #[\NoDiscard]
    private function prepareBulk(PHPMailer $mailer, SmtpServer $server, SmtpBulkMessage $message): ?SendSmtpFailure
    {
        try {
            self::configure($mailer, $server);
            $mailer->setFrom($message->fromAddress, $message->fromName);
            $mailer->addReplyTo($message->replyToAddress, $message->replyToName);
            $mailer->Subject = $message->subject;
            $mailer->Body = $message->body;
            foreach ($message->attachments as [$name, $mediaType, $content]) {
                $mailer->addStringAttachment($content, $name, PHPMailer::ENCODING_BASE64, $mediaType);
            }
            foreach ($message->headers as [$name, $value]) {
                $mailer->addCustomHeader($name, $value);
            }
        } catch (PhpMailerException $error) {
            return $this->failed($mailer, SmtpStep::Other, $error);
        }

        return null;
    }

    /**
     * Replaces the BCC recipients with those of the batch.
     *
     * @param list<array{string, string}> $batch
     */
    #[\NoDiscard]
    private function address(PHPMailer $mailer, array $batch): ?SendSmtpFailure
    {
        $mailer->clearBCCs();

        try {
            foreach ($batch as [$address, $name]) {
                $mailer->addBCC($address, $name);
            }
        } catch (PhpMailerException $error) {
            return $this->failed($mailer, SmtpStep::Recipient, $error);
        }

        return null;
    }

    /**
     * The server, its security, and the plain text format. None of
     * these calls throws.
     */
    private static function configure(PHPMailer $mailer, SmtpServer $server): void
    {
        $mailer->isSMTP();
        $mailer->SMTPDebug = SMTP::DEBUG_OFF;
        $mailer->Debugoutput = static function (): void {};
        $mailer->Host = $server->host;
        $mailer->Port = $server->port;
        $mailer->Timeout = self::TIMEOUT_SECONDS;
        $mailer->getSMTPInstance()->Timelimit = self::TIMEOUT_SECONDS;
        self::secure($mailer, $server->security);
        if ('' !== $server->username) {
            $mailer->SMTPAuth = true;
            $mailer->Username = $server->username;
            $mailer->Password = $server->password;
        }
        $mailer->CharSet = PHPMailer::CHARSET_UTF8;
        $mailer->Encoding = PHPMailer::ENCODING_QUOTED_PRINTABLE;
        // No X-Mailer header: it would only announce the library.
        $mailer->XMailer = ' ';
        $mailer->isHTML(false);
    }

    /**
     * Connects, encrypts, and logs in.
     */
    #[\NoDiscard]
    private function connect(PHPMailer $mailer): ?SendSmtpFailure
    {
        try {
            $mailer->smtpConnect();
        } catch (PhpMailerException $error) {
            $step = self::isMessage($mailer, 'authenticate', $error) ? SmtpStep::Authenticate : SmtpStep::Connect;

            return $this->failed($mailer, $step, $error);
        }

        return null;
    }

    /**
     * Sends the mail over the open connection.
     */
    #[\NoDiscard]
    private function transmit(PHPMailer $mailer): ?SendSmtpFailure
    {
        try {
            $mailer->send();
        } catch (PhpMailerException $error) {
            foreach (self::SEND_STEPS as $key => $step) {
                if (self::isMessage($mailer, $key, $error)) {
                    return $this->failed($mailer, $step, $error);
                }
            }

            return $this->failed($mailer, SmtpStep::Other, $error);
        }

        return null;
    }

    /**
     * Logs the explanation. The exception itself is not logged: its trace
     * may hold the password among the arguments of PHPMailer's own calls.
     */
    #[\NoDiscard]
    private function failed(PHPMailer $mailer, SmtpStep $step, PhpMailerException $error): SendSmtpFailure
    {
        // PHPMailer reports a socket error number there too, such as 111
        // for a refused connection; only reply codes are passed on.
        $code = $mailer->getSMTPInstance()->getError()['smtp_code'] ?? '';
        $code = is_numeric($code) ? (int) $code : 0;
        $failure = new SendSmtpFailure($step, $code >= 200 && $code <= 599 ? $code : null);
        $this->logger->warning('SMTP delivery failed', [
            'failure' => $failure,
            'host' => $mailer->Host,
            'explanation' => '' !== $mailer->ErrorInfo ? $mailer->ErrorInfo : $error->getMessage(),
        ]);

        return $failure;
    }

    /**
     * Whether the exception carries PHPMailer's message of the key.
     */
    private static function isMessage(PHPMailer $mailer, string $key, PhpMailerException $error): bool
    {
        $message = $mailer->getTranslations()[$key] ?? null;

        return is_string($message) && '' !== $message && str_starts_with($error->getMessage(), $message);
    }

    private static function secure(PHPMailer $mailer, SmtpSecurity $security): void
    {
        switch ($security) {
            case SmtpSecurity::Plain:
                $mailer->SMTPSecure = '';
                // Not even opportunistic STARTTLS: "none" means a plain
                // connection, such as to Mailpit in development.
                $mailer->SMTPAutoTLS = false;

                break;

            case SmtpSecurity::StartTls:
                $mailer->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;

                break;

            case SmtpSecurity::Tls:
                $mailer->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;

                break;
        }
    }
}
