<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

/**
 * The signed index, or one of its packages, lacks required fields or has
 * unknown ones. Missing fields are reported before unknown ones.
 */
final readonly class IndexFieldsRejected implements VerifyIndexFailure
{
    /**
     * @param null|int     $package the position of the package, null for the index itself
     * @param list<string> $missing
     * @param list<string> $unknown
     */
    public function __construct(
        public ?int $package,
        public array $missing,
        public array $unknown,
    ) {}
}
