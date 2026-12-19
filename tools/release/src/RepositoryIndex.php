<?php

declare(strict_types=1);

namespace Kcms\Tools\Release;

/**
 * The repository index that lists every published package version
 * (ADR 015). Its JSON bytes are what the publisher signs (ADR 016).
 */
final readonly class RepositoryIndex
{
    public const int FORMAT = 1;

    private const int JSON_FLAGS = JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR;

    /**
     * @param list<PackageEntry> $packages
     */
    public function __construct(
        public string $repository,
        public int $sequence,
        public array $packages,
    ) {
        if ('' === trim($repository)) {
            throw new \InvalidArgumentException('Repository name must not be empty.');
        }
        if ($sequence <= 0) {
            throw new \InvalidArgumentException(sprintf('Sequence %d must be greater than zero.', $sequence));
        }
    }

    /**
     * Adds a new entry to the publisher's release records. Packages are
     * sorted by id, then by version precedence, so equal input always
     * produces the same bytes.
     *
     * @param list<PackageEntry> $records
     */
    public static function build(string $repository, array $records, PackageEntry $new, int $sequence, int $previousSequence): self
    {
        if ($sequence <= $previousSequence) {
            throw new \InvalidArgumentException(sprintf('Sequence %d must be greater than the last published sequence %d.', $sequence, $previousSequence));
        }

        $packages = [...$records, $new];
        usort($packages, static function (PackageEntry $a, PackageEntry $b): int {
            $byId = strcmp($a->id, $b->id);

            return 0 !== $byId ? $byId : SemVer::compare($a->version, $b->version);
        });

        // Versions that differ only in build metadata have equal precedence,
        // so updaters could not order them: they count as duplicates too.
        for ($i = 1, $count = count($packages); $i < $count; ++$i) {
            $previous = $packages[$i - 1];
            $current = $packages[$i];
            if ($previous->id === $current->id && 0 === SemVer::compare($previous->version, $current->version)) {
                throw new \InvalidArgumentException(sprintf('Package %s %s already exists.', $current->id, $current->version));
            }
        }

        return new self($repository, $sequence, $packages);
    }

    public function toJson(): string
    {
        $packages = [];
        foreach ($this->packages as $package) {
            $entry = $package->toArray();
            $entry['requires'] = (object) $entry['requires'];
            $packages[] = $entry;
        }

        return json_encode([
            'format' => self::FORMAT,
            'repository' => $this->repository,
            'sequence' => $this->sequence,
            'packages' => $packages,
        ], self::JSON_FLAGS)."\n";
    }
}
