<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * A semester from its first day until the next semester starts (PRD 005).
 * The days are in the form YYYY-MM-DD. The newest semester has no next
 * start: it is open until another semester starts after it.
 */
final readonly class Semester
{
    public function __construct(
        public string $id,
        public string $displayName,
        public string $startsOn,
        public ?string $nextStartsOn = null,
    ) {}

    /**
     * The last day: the day before the next semester starts, or null for
     * the newest semester, which is open.
     */
    public function endsOn(): ?string
    {
        if (null === $this->nextStartsOn) {
            return null;
        }
        $next = \DateTimeImmutable::createFromFormat('!Y-m-d', $this->nextStartsOn, new \DateTimeZone('UTC'));
        if (false === $next) {
            throw new Unrecoverable('a semester starts on a date in the form YYYY-MM-DD: the API checks it and the column is a DATE');
        }

        return $next->modify('-1 day')->format('Y-m-d');
    }

    /**
     * Whether the day lies in the semester: from its start up to the day
     * before the next semester starts.
     *
     * @param string $day in the form YYYY-MM-DD
     */
    public function includes(string $day): bool
    {
        return $this->startsOn <= $day && (null === $this->nextStartsOn || $day < $this->nextStartsOn);
    }
}
