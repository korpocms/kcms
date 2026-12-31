<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Model;

/**
 * The first and the last start of all Chargiertermine, null without any.
 * Timed ones are UTC times, all-day ones days at midnight UTC, which
 * stand for a day without a zone, so each kind has its own.
 */
final readonly class DateSpan
{
    public function __construct(
        public ?\DateTimeImmutable $firstTimed,
        public ?\DateTimeImmutable $lastTimed,
        public ?\DateTimeImmutable $firstAllDay,
        public ?\DateTimeImmutable $lastAllDay,
    ) {}
}
