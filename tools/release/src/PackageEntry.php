<?php

declare(strict_types=1);

namespace Kcms\Tools\Release;

/**
 * One package version in the repository index (ADR 015).
 */
final readonly class PackageEntry
{
    private const array FIELDS = ['id', 'type', 'version', 'requires', 'location', 'size', 'sha256'];

    private const array OPTIONAL_FIELDS = ['provides'];

    /**
     * @param array<string, string> $requires
     * @param list<string>          $providedContracts
     */
    public function __construct(
        public string $id,
        public string $type,
        public string $version,
        public array $requires,
        public string $location,
        public int $size,
        public string $sha256,
        public array $providedContracts = [],
    ) {
        // The manifest holds the rules for the fields both share.
        new PackageManifest($id, $type, $version, $requires, $providedContracts);

        if ('' === $location || str_starts_with($location, '/') || str_contains($location, '\\')) {
            throw new \InvalidArgumentException(sprintf('Location "%s" must be a relative path with forward slashes.', $location));
        }
        if (in_array('..', explode('/', $location), true)) {
            throw new \InvalidArgumentException(sprintf('Location "%s" must not contain a ".." segment.', $location));
        }
        if (1 === preg_match('/^[a-zA-Z][a-zA-Z0-9+.-]*:/', $location)) {
            throw new \InvalidArgumentException(sprintf('Location "%s" must be relative, not a URL.', $location));
        }
        if ($size <= 0) {
            throw new \InvalidArgumentException(sprintf('Size %d must be greater than zero.', $size));
        }
        if (1 !== preg_match('/^[0-9a-f]{64}$/D', $sha256)) {
            throw new \InvalidArgumentException(sprintf('SHA-256 "%s" must be 64 lowercase hexadecimal characters.', $sha256));
        }
    }

    public static function fromManifest(PackageManifest $manifest, string $location, int $size, string $sha256): self
    {
        return new self($manifest->id, $manifest->type, $manifest->version, $manifest->requires, $location, $size, $sha256, $manifest->providedContracts);
    }

    /**
     * @param array<mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $missing = array_diff(self::FIELDS, array_keys($data));
        if ([] !== $missing) {
            throw new \InvalidArgumentException(sprintf('Package entry is missing: %s.', implode(', ', $missing)));
        }
        $unknown = array_diff(array_keys($data), self::FIELDS, self::OPTIONAL_FIELDS);
        if ([] !== $unknown) {
            throw new \InvalidArgumentException(sprintf('Package entry has unknown fields: %s.', implode(', ', $unknown)));
        }

        $location = $data['location'];
        $size = $data['size'];
        $sha256 = $data['sha256'];
        if (!is_string($location)) {
            throw new \InvalidArgumentException('Field "location" must be a string.');
        }
        if (!is_int($size)) {
            throw new \InvalidArgumentException('Field "size" must be an integer.');
        }
        if (!is_string($sha256)) {
            throw new \InvalidArgumentException('Field "sha256" must be a string.');
        }

        $manifest = PackageManifest::fromArray(['format' => PackageManifest::FORMAT] + $data);

        return self::fromManifest($manifest, $location, $size, $sha256);
    }

    /**
     * The "provides" field appears only when the package provides contracts.
     *
     * @return array{id: string, type: string, version: string, requires: array<string, string>, location: string, size: int, sha256: string, provides?: array{contracts: list<string>}}
     */
    public function toArray(): array
    {
        $entry = [
            'id' => $this->id,
            'type' => $this->type,
            'version' => $this->version,
            'requires' => $this->requires,
            'location' => $this->location,
            'size' => $this->size,
            'sha256' => $this->sha256,
        ];
        if ([] !== $this->providedContracts) {
            $entry['provides'] = ['contracts' => $this->providedContracts];
        }

        return $entry;
    }
}
