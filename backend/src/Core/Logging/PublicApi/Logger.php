<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

use Psr\Log\LoggerInterface;
use Psr\Log\LoggerTrait;
use Psr\Log\LogLevel;

/**
 * The PSR-3 logger of one channel. Messages are fixed English texts
 * without values, such as "Block renderer failed"; values go into the
 * context (ADR 035). Placeholders are not interpolated.
 */
final class Logger implements LoggerInterface
{
    use LoggerTrait;

    public function __construct(
        private readonly Log $log,
        public readonly string $channel,
    ) {}

    /**
     * @param array<mixed> $context
     */
    public function log(mixed $level, string|\Stringable $message, array $context = []): void
    {
        $this->log->record($this->channel, $level, $message, $context);
    }

    /**
     * Records an activity event, shown in the activity view as a sentence
     * from the message catalogue (ADR 035).
     *
     * @param array<string, mixed> $params values for the sentence; personal data only as IDs
     */
    public function activity(ActivityEvent $event, array $params = []): void
    {
        $this->log->record($this->channel, LogLevel::INFO, 'Activity', [], $event, $params);
    }
}
