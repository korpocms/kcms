<?php

declare(strict_types=1);

namespace Kcms\Tools\Release;

/**
 * The kcms-package.json file at the root of every package archive (ADR 014).
 */
final readonly class PackageManifest
{
    public const int FORMAT = 1;

    public const string FILE_NAME = 'kcms-package.json';

    private const array TYPES = ['core', 'plugin'];

    private const int JSON_FLAGS = JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR;

    /**
     * @param array<string, string> $requires          e.g. ['php' => '>=8.5'] or, for plugins, ['contract' => '^1.2']
     * @param list<string>          $providedContracts core only: the contract versions it implements, e.g. ['1.2.0']
     */
    public function __construct(
        public string $id,
        public string $type,
        public string $version,
        public array $requires,
        public array $providedContracts = [],
    ) {
        if (1 !== preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/D', $id)) {
            throw new \InvalidArgumentException(sprintf('Package id "%s" must be lowercase letters and digits separated by single hyphens.', $id));
        }
        if (!in_array($type, self::TYPES, true)) {
            throw new \InvalidArgumentException(sprintf('Package type "%s" must be one of: %s.', $type, implode(', ', self::TYPES)));
        }
        if (!SemVer::isValid($version)) {
            throw new \InvalidArgumentException(sprintf('Package version "%s" is not a SemVer 2.0 version.', $version));
        }
        foreach ($requires as $name => $constraint) {
            if ('' === $name || '' === $constraint) {
                throw new \InvalidArgumentException('Package requirements must have non-empty names and constraints.');
            }
        }
        if ([] !== $providedContracts && 'core' !== $type) {
            throw new \InvalidArgumentException('Only core packages provide contracts.');
        }
        foreach ($providedContracts as $contract) {
            if (!SemVer::isValid($contract)) {
                throw new \InvalidArgumentException(sprintf('Provided contract version "%s" is not a SemVer 2.0 version.', $contract));
            }
        }
        if (count(array_unique($providedContracts)) !== count($providedContracts)) {
            throw new \InvalidArgumentException('Provided contract versions must not repeat.');
        }
    }

    /**
     * Takes the PHP requirement from composer.json's require.php, when present.
     */
    /**
     * @param array<string, string> $extraRequires     such as ['contract' => '^1.2'] for plugins
     * @param list<string>          $providedContracts
     */
    public static function fromComposerJson(string $composerJsonPath, string $id, string $type, string $version, array $extraRequires = [], array $providedContracts = []): self
    {
        $composer = self::decode(self::read($composerJsonPath), $composerJsonPath);
        $require = $composer['require'] ?? [];
        if (!is_array($require)) {
            throw new \InvalidArgumentException(sprintf('"require" in %s must be an object.', $composerJsonPath));
        }

        $php = $require['php'] ?? null;
        if (null !== $php && !is_string($php)) {
            throw new \InvalidArgumentException(sprintf('"require.php" in %s must be a string.', $composerJsonPath));
        }

        return new self($id, $type, $version, (null === $php ? [] : ['php' => $php]) + $extraRequires, $providedContracts);
    }

    /**
     * Reads the manifest from the archive root without extracting anything.
     */
    public static function fromArchive(string $zipPath): self
    {
        $zip = new \ZipArchive();
        if (true !== $zip->open($zipPath, \ZipArchive::RDONLY)) {
            throw new \InvalidArgumentException(sprintf('Cannot open %s as a ZIP archive.', $zipPath));
        }

        try {
            $json = $zip->getFromName(self::FILE_NAME);
        } finally {
            $zip->close();
        }

        if (false === $json) {
            throw new \InvalidArgumentException(sprintf('%s has no %s at its root.', $zipPath, self::FILE_NAME));
        }

        return self::fromArray(self::decode($json, $zipPath.':'.self::FILE_NAME));
    }

    /**
     * Fields beyond the common ones are ignored; package types may add them.
     *
     * @param array<mixed> $data
     */
    public static function fromArray(array $data): self
    {
        if (self::FORMAT !== ($data['format'] ?? null)) {
            throw new \InvalidArgumentException(sprintf('Manifest format must be %d.', self::FORMAT));
        }

        return new self(
            self::string($data, 'id'),
            self::string($data, 'type'),
            self::string($data, 'version'),
            self::requires($data),
            self::providedContracts($data),
        );
    }

    public function toJson(): string
    {
        $manifest = [
            'format' => self::FORMAT,
            'id' => $this->id,
            'type' => $this->type,
            'version' => $this->version,
            'requires' => (object) $this->requires,
        ];
        if ([] !== $this->providedContracts) {
            $manifest['provides'] = ['contracts' => $this->providedContracts];
        }

        return json_encode($manifest, self::JSON_FLAGS)."\n";
    }

    /**
     * Reads the optional "provides": {"contracts": [...]} object.
     *
     * @param array<mixed> $data
     *
     * @return list<string>
     */
    private static function providedContracts(array $data): array
    {
        if (!array_key_exists('provides', $data)) {
            return [];
        }
        $provides = $data['provides'];
        if (!is_array($provides) || ['contracts'] !== array_keys($provides) || !is_array($provides['contracts']) || !array_is_list($provides['contracts'])) {
            throw new \InvalidArgumentException('Field "provides" must be an object with only a "contracts" list.');
        }

        $contracts = [];
        foreach ($provides['contracts'] as $contract) {
            if (!is_string($contract)) {
                throw new \InvalidArgumentException('Field "provides.contracts" must list version strings.');
            }
            $contracts[] = $contract;
        }

        return $contracts;
    }

    /**
     * @param array<mixed> $data
     */
    private static function string(array $data, string $field): string
    {
        $value = $data[$field] ?? null;
        if (!is_string($value)) {
            throw new \InvalidArgumentException(sprintf('Field "%s" must be a string.', $field));
        }

        return $value;
    }

    /**
     * @param array<mixed> $data
     *
     * @return array<string, string>
     */
    private static function requires(array $data): array
    {
        $value = $data['requires'] ?? null;
        if (!is_array($value)) {
            throw new \InvalidArgumentException('Field "requires" must be an object.');
        }

        $requires = [];
        foreach ($value as $name => $constraint) {
            if (!is_string($name) || !is_string($constraint)) {
                throw new \InvalidArgumentException('Field "requires" must map names to constraint strings.');
            }
            $requires[$name] = $constraint;
        }

        return $requires;
    }

    private static function read(string $path): string
    {
        $contents = is_file($path) ? file_get_contents($path) : false;
        if (false === $contents) {
            throw new \InvalidArgumentException(sprintf('Cannot read %s.', $path));
        }

        return $contents;
    }

    /**
     * @return array<mixed>
     */
    private static function decode(string $json, string $source): array
    {
        try {
            $data = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            throw new \InvalidArgumentException(sprintf('%s is not valid JSON: %s', $source, $e->getMessage()), 0, $e);
        }
        if (!is_array($data)) {
            throw new \InvalidArgumentException(sprintf('%s must contain a JSON object.', $source));
        }

        return $data;
    }
}
