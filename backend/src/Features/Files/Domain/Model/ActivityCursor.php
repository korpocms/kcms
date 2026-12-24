<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * Where a page of the activity log ends: entries older than this, or as
 * old with a smaller ID, come next.
 */
final readonly class ActivityCursor
{
    private const string FORMAT = '/^(\d{14})-([0-9a-f-]{36})$/D';

    public function __construct(
        public \DateTimeImmutable $occurredAt,
        public string $id,
    ) {}

    public static function parse(string $value): ?self
    {
        if (1 !== preg_match(self::FORMAT, $value, $matches)) {
            return null;
        }
        $occurredAt = \DateTimeImmutable::createFromFormat('!YmdHis', $matches[1], new \DateTimeZone('UTC'));

        return false === $occurredAt ? null : new self($occurredAt, $matches[2]);
    }

    public static function after(ActivityEntry $entry): self
    {
        return new self($entry->occurredAt, $entry->id);
    }

    public function value(): string
    {
        return $this->occurredAt->setTimezone(new \DateTimeZone('UTC'))->format('YmdHis').'-'.$this->id;
    }
}
