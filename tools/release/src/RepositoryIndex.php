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
     * @param ?string            $expires  RFC 3339 UTC time after which installations reject the index, e.g. 2027-01-04T00:00:00Z
     */
    public function __construct(
        public string $repository,
        public int $sequence,
        public array $packages,
        public ?string $expires = null,
    ) {
        if ('' === trim($repository)) {
            throw new \InvalidArgumentException('Repository name must not be empty.');
        }
        if ($sequence <= 0) {
            throw new \InvalidArgumentException(sprintf('Sequence %d must be greater than zero.', $sequence));
        }
        if (null !== $expires && !self::isUtcTime($expires)) {
            throw new \InvalidArgumentException(sprintf('Expiry "%s" must be an RFC 3339 UTC time such as 2027-01-04T00:00:00Z.', $expires));
        }
    }

    /**
     * Accepts only the form YYYY-MM-DDTHH:MM:SSZ, without fractions or offsets.
     */
    public static function isUtcTime(string $time): bool
    {
        $parsed = \DateTimeImmutable::createFromFormat('!Y-m-d\TH:i:s\Z', $time, new \DateTimeZone('UTC'));

        return false !== $parsed && $parsed->format('Y-m-d\TH:i:s\Z') === $time;
    }

    /**
     * Builds the index from the publisher's release records, plus a new
     * entry if one is being published. Packages are sorted by id, then by
     * version precedence, so equal input always produces the same bytes.
     * With $keepRecent, only the versions Retention selects are listed;
     * duplicates are checked over all records before that.
     *
     * @param list<PackageEntry> $records
     */
    public static function build(string $repository, array $records, ?PackageEntry $new, int $sequence, int $previousSequence, ?string $expires = null, ?int $keepRecent = null): self
    {
        if ($sequence <= $previousSequence) {
            throw new \InvalidArgumentException(sprintf('Sequence %d must be greater than the last published sequence %d.', $sequence, $previousSequence));
        }

        $packages = null === $new ? $records : [...$records, $new];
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

        if (null !== $keepRecent) {
            $packages = Retention::select($packages, $keepRecent);
        }

        return new self($repository, $sequence, $packages, $expires);
    }

    public function toJson(): string
    {
        $packages = [];
        foreach ($this->packages as $package) {
            $entry = $package->toArray();
            $entry['requires'] = (object) $entry['requires'];
            $packages[] = $entry;
        }

        $index = [
            'format' => self::FORMAT,
            'repository' => $this->repository,
            'sequence' => $this->sequence,
        ];
        if (null !== $this->expires) {
            $index['expires'] = $this->expires;
        }
        $index['packages'] = $packages;

        return json_encode($index, self::JSON_FLAGS)."\n";
    }
}
