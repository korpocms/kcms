<?php

declare(strict_types=1);

namespace Kcms\Tools\Release;

/**
 * Chooses which package versions the published index lists. Updaters pick
 * the newest candidate directly, so older versions are only needed by
 * installations that stay on a release line.
 */
final class Retention
{
    private function __construct() {}

    /**
     * Per package id: every version among the newest $keepRecent (pre-releases included),
     * plus the newest non-pre-release version of every major.minor line.
     *
     * @param list<PackageEntry> $entries
     *
     * @return list<PackageEntry> same order as the input
     */
    public static function select(array $entries, int $keepRecent): array
    {
        if ($keepRecent < 1) {
            throw new \InvalidArgumentException(sprintf('Number of recent versions to keep %d must be at least 1.', $keepRecent));
        }

        /** @var array<string, list<int>> $byId input positions per package id */
        $byId = [];
        foreach ($entries as $position => $entry) {
            $byId[$entry->id][] = $position;
        }

        $kept = [];
        foreach ($byId as $positions) {
            usort($positions, static fn (int $a, int $b): int => SemVer::compare($entries[$b]->version, $entries[$a]->version));

            foreach (array_slice($positions, 0, $keepRecent) as $position) {
                $kept[$position] = true;
            }

            $lines = [];
            foreach ($positions as $position) {
                $version = $entries[$position]->version;
                if (self::isPrerelease($version)) {
                    continue;
                }
                $line = self::line($version);
                if (!isset($lines[$line])) {
                    $lines[$line] = true;
                    $kept[$position] = true;
                }
            }
        }

        $selected = [];
        foreach ($entries as $position => $entry) {
            if (isset($kept[$position])) {
                $selected[] = $entry;
            }
        }

        return $selected;
    }

    private static function isPrerelease(string $version): bool
    {
        return str_contains(explode('+', $version, 2)[0], '-');
    }

    /**
     * The major.minor part, e.g. "1.2" for "1.2.3".
     */
    private static function line(string $version): string
    {
        $parts = explode('.', $version, 3);

        return $parts[0].'.'.($parts[1] ?? '');
    }
}
