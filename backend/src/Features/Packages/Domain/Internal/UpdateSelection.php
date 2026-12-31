<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Model\IndexEntry;
use Kcms\Features\Packages\Domain\Model\InstalledPackage;
use Kcms\Features\Packages\Domain\Model\UpdateCandidate;
use Kcms\Features\Packages\Domain\Model\VerifiedIndex;

/**
 * Finds the versions in a verified index that may update installed packages:
 *
 * - only packages bound to this source (ADR 015), so another source can
 *   never take over an installed package;
 * - core only from the official source (ADR 015);
 * - only versions strictly newer than the installed one, never equal or
 *   lower (ADR 017);
 * - prereleases only while the installed version is itself a prerelease,
 *   so a stable installation stays on releases and a test installation
 *   keeps receiving test builds. (proposed overnight, pending review)
 *
 * Of the candidates, newest() selects the one to record.
 */
final class UpdateSelection
{
    /**
     * @param list<InstalledPackage> $installed
     *
     * @return list<UpdateCandidate> sorted by package id, then version precedence
     */
    public function candidates(VerifiedIndex $index, array $installed, string $sourceId, bool $officialSource): array
    {
        $candidates = [];
        foreach ($installed as $package) {
            if ($package->sourceId !== $sourceId || !$officialSource) {
                continue;
            }
            $installedVersion = SemanticVersion::parse($package->version);
            if ($installedVersion instanceof ParseSemanticVersionFailure) {
                // Without a comparable installed version, nothing is provably newer.
                continue;
            }

            $newer = array_filter(
                $index->packages,
                static fn (IndexEntry $entry): bool => self::isUpdate($entry, $package, $installedVersion),
            );
            foreach ($newer as $entry) {
                $candidates[] = new UpdateCandidate($package, $entry);
            }
        }

        usort($candidates, static function (UpdateCandidate $a, UpdateCandidate $b): int {
            $byId = strcmp($a->entry->id, $b->entry->id);

            return 0 !== $byId
                ? $byId
                : SemanticVersion::ofChecked($a->entry->version)->compareTo(SemanticVersion::ofChecked($b->entry->version));
        });

        return $candidates;
    }

    /**
     * The newest version of each package that runs on this PHP version,
     * or its newest one if none does, so administrators see what it needs.
     *
     * @param list<UpdateCandidate> $candidates sorted as candidates() returns them
     *
     * @return list<UpdateCandidate>
     */
    public function newest(array $candidates, PhpRequirement $php): array
    {
        $newest = [];
        $suitable = [];
        foreach ($candidates as $candidate) {
            $newest[$candidate->entry->id] = $candidate;
            if (null === $php->check($candidate->entry)) {
                $suitable[$candidate->entry->id] = $candidate;
            }
        }

        return array_values([...$newest, ...$suitable]);
    }

    private static function isUpdate(IndexEntry $entry, InstalledPackage $package, SemanticVersion $installedVersion): bool
    {
        if ($entry->id !== $package->id) {
            return false;
        }
        $version = SemanticVersion::ofChecked($entry->version);
        if ($version->isPrerelease() && !$installedVersion->isPrerelease()) {
            return false;
        }

        return $version->compareTo($installedVersion) > 0;
    }
}
