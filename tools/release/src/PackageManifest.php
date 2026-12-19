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
     * @param array<string, string> $requires e.g. ['php' => '>=8.5']
     */
    public function __construct(
        public string $id,
        public string $type,
        public string $version,
        public array $requires,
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
    }

    /**
     * Takes the PHP requirement from composer.json's require.php, when present.
     */
    public static function fromComposerJson(string $composerJsonPath, string $id, string $type, string $version): self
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

        return new self($id, $type, $version, null === $php ? [] : ['php' => $php]);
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
        );
    }

    public function toJson(): string
    {
        return json_encode([
            'format' => self::FORMAT,
            'id' => $this->id,
            'type' => $this->type,
            'version' => $this->version,
            'requires' => (object) $this->requires,
        ], self::JSON_FLAGS)."\n";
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
