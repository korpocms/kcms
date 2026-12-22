<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Logging\Internal\ContextNormalizer;
use Kcms\Core\Logging\Internal\Levels;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Psr\Log\LogLevel;
use Random\RandomException;

/**
 * The log of one request or job (ADR 035). It hands out PSR-3 loggers per
 * channel, buffers their entries, and writes them in one batch when it is
 * flushed at the end, outside any transaction. If the sink fails, or no
 * sink is configured, the entries go to the fallback sink.
 */
final class Log
{
    private const string CHANNEL = '/^[a-z][a-z0-9_.-]*(:[a-z0-9][a-z0-9_.-]*)?$/';

    private const int MAX_CHANNEL_LENGTH = 64;

    private const int MAX_MESSAGE_LENGTH = 255;

    /**
     * Beyond this many entries, the entries of a runaway loop are counted
     * and dropped instead of exhausting memory.
     */
    private const int BUFFER_LIMIT = 1000;

    /** @var list<LogEntry> */
    private array $buffer = [];

    private int $dropped = 0;

    private ?string $actor = null;

    private bool $flushing = false;

    /** @var array<string, Logger> */
    private array $loggers = [];

    /**
     * @param string $correlationId the ID that links the entries; open() creates a random one
     */
    public function __construct(
        private readonly Clock $clock,
        private readonly ?LogSink $sink,
        private readonly FallbackLogSink $fallbackSink,
        private readonly string $correlationId,
        private readonly bool $debug = false,
        private readonly int $retentionDays = 90,
    ) {}

    /**
     * The log of a new request or job, with a random correlation ID.
     */
    #[\NoDiscard]
    public static function open(
        Clock $clock,
        ?LogSink $sink,
        FallbackLogSink $fallbackSink,
        bool $debug = false,
        int $retentionDays = 90,
    ): OpenLogFailure|self {
        try {
            $correlationId = bin2hex(random_bytes(16));
        } catch (RandomException) {
            return OpenLogFailure::RandomnessUnavailable;
        }

        return new self($clock, $sink, $fallbackSink, $correlationId, $debug, $retentionDays);
    }

    /**
     * The PSR-3 logger of a channel: a core module, a feature, a library
     * such as "doctrine" or "frontend". Channel names are fixed by the
     * code, so an invalid one is a bug.
     */
    public function channel(string $channel): Logger
    {
        if (strlen($channel) > self::MAX_CHANNEL_LENGTH || 1 !== preg_match(self::CHANNEL, $channel)) {
            throw new Unrecoverable(sprintf('Log channels are lower-case names of at most 64 characters, but "%s" is not.', $channel));
        }

        return $this->loggers[$channel] ??= new Logger($this, $channel);
    }

    /**
     * The ID that links all entries of this request or job. It is returned
     * to the frontend so its entries share it.
     */
    public function correlationId(): string
    {
        return $this->correlationId;
    }

    /**
     * Sets the user ID recorded with later entries, once the request's
     * principal is known.
     */
    public function setActor(?string $userId): void
    {
        $this->actor = $userId;
    }

    /**
     * Adds an entry. Loggers call this; other code logs through a channel.
     *
     * @param array<mixed> $context
     * @param array<mixed> $params
     */
    public function record(string $channel, mixed $level, string|\Stringable $message, array $context = [], ?ActivityEvent $event = null, array $params = []): void
    {
        $level = Levels::validate($level);
        if (Levels::isDebug($level) && !$this->debug) {
            return;
        }
        if (count($this->buffer) >= self::BUFFER_LIMIT) {
            ++$this->dropped;

            return;
        }
        $this->buffer[] = $this->entry($channel, $level, $message, $context, $event, $params);
    }

    /**
     * Writes the buffered entries to the sink, or to the fallback sink if
     * there is none or it fails.
     */
    public function flush(): void
    {
        if ($this->flushing) {
            return;
        }
        $this->flushing = true;

        try {
            $entries = $this->take();
            if ([] === $entries) {
                return;
            }
            if (null === $this->sink) {
                $this->fallbackSink->write($entries);

                return;
            }

            $written = false;

            try {
                $failure = $this->sink->write($entries);
                $written = true;
            } finally {
                if (!$written) {
                    // A bug unwinds through the sink: keep the entries,
                    // above all the one that records the crash.
                    $this->fallbackSink->write([
                        ...$entries,
                        $this->entry('logging', LogLevel::ERROR, 'Log sink crashed', []),
                    ]);
                }
            }
            if (null !== $failure) {
                $this->fallbackSink->write([
                    ...$entries,
                    $this->entry('logging', LogLevel::ERROR, 'Log sink failed', ['failure' => $failure]),
                ]);
            }
        } finally {
            $this->flushing = false;
        }
    }

    /**
     * Flushes the buffer when PHP shuts down, also after a fatal error,
     * which is recorded first.
     */
    public function flushOnShutdown(): void
    {
        register_shutdown_function(function (): void {
            $error = error_get_last();
            if (null !== $error && 0 !== ($error['type'] & (E_ERROR | E_PARSE | E_CORE_ERROR | E_COMPILE_ERROR | E_USER_ERROR))) {
                $this->record('php', LogLevel::CRITICAL, 'Fatal error', [
                    'error' => $error['message'],
                    'file' => $error['file'],
                    'line' => $error['line'],
                ]);
            }
            $this->flush();
        });
    }

    /**
     * Removes and returns the buffered entries, with a warning about the
     * entries dropped since the last flush.
     *
     * @return list<LogEntry>
     */
    private function take(): array
    {
        $entries = $this->buffer;
        if ($this->dropped > 0) {
            $entries[] = $this->entry('logging', LogLevel::WARNING, 'Log entries dropped', ['count' => $this->dropped]);
        }
        $this->buffer = [];
        $this->dropped = 0;

        return $entries;
    }

    /**
     * @param array<mixed> $context
     * @param array<mixed> $params
     */
    private function entry(string $channel, string $level, string|\Stringable $message, array $context, ?ActivityEvent $event = null, array $params = []): LogEntry
    {
        $time = $this->clock->now();

        try {
            $expiresAt = $time->modify(sprintf('+%d days', $this->retentionDays));
        } catch (\DateMalformedStringException $e) {
            throw new Unrecoverable('a whole number of days is a valid relative date', $e);
        }

        return new LogEntry(
            time: $time,
            level: $level,
            channel: $channel,
            message: mb_substr((string) $message, 0, self::MAX_MESSAGE_LENGTH),
            context: ContextNormalizer::normalize($context),
            event: null === $event ? null : (string) $event->value,
            params: ContextNormalizer::normalize($params),
            actor: $this->actor,
            correlation: $this->correlationId,
            expiresAt: $expiresAt,
        );
    }
}
