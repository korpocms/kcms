<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Psr\Log\LoggerInterface;

/**
 * The send log in the table core_mail_send_log (ADR 031): time, sending
 * feature, subject, recipients, and outcome of every send, never the
 * body. Its rows expire after the log retention (ADR 033, ADR 035).
 *
 * A send that cannot be recorded is logged; it does not undo or fail a
 * send that already happened.
 */
final readonly class SendLog
{
    public const string TABLE = 'core_mail_send_log';

    public const string SENT = 'sent';

    public const string FAILED = 'failed';

    private const string TIME_FORMAT = 'Y-m-d H:i:s';

    private const int MAX_TEXT_LENGTH = 255;

    public function __construct(
        private Persistence $persistence,
        private Clock $clock,
        private LoggerInterface $logger,
        private int $retentionDays,
    ) {}

    /**
     * @param list<string>            $recipients the recipients' addresses
     * @param self::FAILED|self::SENT $outcome
     * @param null|string             $error      why the send failed, such as "Authenticate (SMTP 535)"
     */
    public function record(string $feature, string $subject, array $recipients, string $outcome, ?string $error = null): void
    {
        $utc = new \DateTimeZone('UTC');
        $now = $this->clock->now()->setTimezone($utc);

        try {
            $expiresAt = $now->modify(sprintf('+%d days', $this->retentionDays));
        } catch (\DateMalformedStringException $e) {
            throw new Unrecoverable('a whole number of days is a valid relative date', $e);
        }
        $failure = $this->persistence->executeStatement(
            'INSERT INTO '.self::TABLE.' (sent_at, feature, subject, recipients, outcome, error, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
                $now->format(self::TIME_FORMAT),
                $feature,
                mb_substr($subject, 0, self::MAX_TEXT_LENGTH),
                self::encode($recipients),
                $outcome,
                null === $error ? null : mb_substr($error, 0, self::MAX_TEXT_LENGTH),
                $expiresAt->format(self::TIME_FORMAT),
            ],
        );
        if ($failure instanceof ExecuteStatementFailure) {
            $this->logger->error('Mail send not recorded', ['feature' => $feature, 'failure' => $failure]);
        }
    }

    /**
     * @param list<string> $recipients
     */
    private static function encode(array $recipients): string
    {
        try {
            return json_encode($recipients, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        } catch (\JsonException $error) {
            throw new Unrecoverable('recipient addresses are checked e-mail addresses, which always encode as JSON', $error);
        }
    }
}
