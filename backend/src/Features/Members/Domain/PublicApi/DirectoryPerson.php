<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A person of the association as every logged-in user sees them: the
 * status today, and the days they joined, left, and died, and the next
 * birthday if it falls within a week, each YYYY-MM-DD or null.
 */
final readonly class DirectoryPerson
{
    public function __construct(
        public string $id,
        public string $firstName,
        public string $lastName,
        public ?string $statusId,
        /** The day of the first status change. */
        public ?string $joinedOn,
        public ?string $leftAt,
        public ?string $diedAt,
        public ?string $nickname = null,
        public bool $hasPhoto = false,
        public ?string $nextBirthday = null,
    ) {}
}
