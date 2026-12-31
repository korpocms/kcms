<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Composer\Semver\Semver;
use Kcms\Features\Packages\Domain\Model\IndexEntry;

/**
 * Whether a release runs on the PHP version of this server. The update
 * check selects by it, the update run starts and checks an update by it,
 * and the overview explains it.
 */
final readonly class PhpRequirement
{
    public function __construct(public string $phpVersion = PHP_VERSION) {}

    /**
     * Null if the release runs on this PHP version.
     */
    #[\NoDiscard]
    public function check(IndexEntry $entry): ?CheckPhpRequirementFailure
    {
        $constraint = self::constraint($entry);
        if (null === $constraint) {
            return null;
        }

        try {
            return Semver::satisfies($this->phpVersion, $constraint) ? null : CheckPhpRequirementFailure::NotSatisfied;
        } catch (\UnexpectedValueException) {
            return CheckPhpRequirementFailure::InvalidConstraint;
        }
    }

    /**
     * The PHP constraint of the release, such as ">=8.5", or null if it
     * has none.
     */
    public static function constraint(IndexEntry $entry): ?string
    {
        return $entry->requires['php'] ?? null;
    }
}
