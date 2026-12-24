<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Activity\Fakes;

use Kcms\Features\Activity\Domain\Extensions\UserNames;
use Kcms\Features\Activity\Domain\Extensions\UserNamesFailure;

/**
 * User names from a fixed list, or a failure for every call. It records
 * the IDs of each call.
 */
final class FixedUserNames implements UserNames
{
    /** @var list<list<string>> */
    public array $calls = [];

    /**
     * @param array<string, string> $names by user ID
     */
    public function __construct(
        private readonly array $names = [],
        private readonly bool $unavailable = false,
    ) {}

    public function names(array $ids): array|UserNamesFailure
    {
        $this->calls[] = $ids;
        if ($this->unavailable) {
            return UserNamesFailure::Failed;
        }

        return array_intersect_key($this->names, array_flip($ids));
    }
}
