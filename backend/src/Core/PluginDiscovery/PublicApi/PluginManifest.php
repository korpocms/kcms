<?php

declare(strict_types=1);

namespace Kcms\Core\PluginDiscovery\PublicApi;

use Composer\Semver\VersionParser;

/**
 * A validated plugin manifest, kcms-package.json (ADR 010, ADR 014). The
 * manifest is versioned strictly: the core accepts the formats it knows,
 * rejects unknown fields at every level, and rejects a higher format as
 * needing a newer KCMS. Format 1:
 *
 *     {
 *       "format": 1,
 *       "id": "example",
 *       "type": "plugin",
 *       "version": "0.1.0",
 *       "name": "Example",
 *       "publisher": "KCMS project",
 *       "requires": { "php": ">=8.5", "contract": "^0.1", "extensions": [] },
 *       "backend": {
 *         "entry": "KcmsPlugin\\Example\\ExamplePlugin",
 *         "autoload": "backend/src",
 *         "migrations": { "directory": "backend/migrations", "namespace": "KcmsPlugin\\Example\\Migrations" }
 *       },
 *       "frontend": { "entry": "index.js" }
 *     }
 *
 * "requires.extensions", "backend.migrations", and "frontend" are
 * optional. Paths are relative to the plugin directory, inside its
 * backend/ role directory; the frontend entry is relative to frontend/.
 * Plugins cannot depend on other plugins (ADR 009). The parsed manifest
 * holds its paths resolved to absolute paths inside the plugin directory.
 */
final readonly class PluginManifest
{
    public const int FORMAT = 1;

    private const int MAX_BYTES = 65536;

    private const int MAX_TEXT_LENGTH = 100;

    /** A lower-case ID of at most 32 characters; single hyphens separate words (ADR 011). */
    private const string ID = '/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/D';

    private const int MAX_ID_LENGTH = 32;

    private const string SEMVER = '/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)'
        .'(-(0|[1-9][0-9]*|[0-9]*[a-zA-Z-][0-9a-zA-Z-]*)(\.(0|[1-9][0-9]*|[0-9]*[a-zA-Z-][0-9a-zA-Z-]*))*)?'
        .'(\+[0-9a-zA-Z-]+(\.[0-9a-zA-Z-]+)*)?$/D';

    private const string CLASS_PATH = '/^[A-Za-z_][A-Za-z0-9_]*(\\\[A-Za-z_][A-Za-z0-9_]*)*$/D';

    private const string RELATIVE_PATH = '/^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/D';

    private const string PLUGIN_NAMESPACE = 'KcmsPlugin';

    /**
     * @param string       $directory           the plugin directory, absolute
     * @param string       $namespace           the namespace of the plugin's classes, "KcmsPlugin\<Name>\"
     * @param list<string> $extensions          the PHP extensions the plugin requires
     * @param string       $autoloadDirectory   the directory of the classes in the plugin's namespace, absolute
     * @param null|string  $migrationsDirectory the directory of the plugin's migrations, absolute, if it has any
     * @param null|string  $migrationsNamespace the namespace of its migration classes, if it has any
     * @param null|string  $frontendEntry       the entry module of its frontend bundle, relative to its frontend directory
     */
    public function __construct(
        public string $directory,
        public string $id,
        public string $version,
        public string $name,
        public string $publisher,
        public string $phpConstraint,
        public string $contractConstraint,
        public array $extensions,
        public string $namespace,
        public string $entryClass,
        public string $autoloadDirectory,
        public ?string $migrationsDirectory,
        public ?string $migrationsNamespace,
        public ?string $frontendEntry,
    ) {}

    /**
     * @throws PluginRejected
     */
    public static function fromDirectory(string $directory, string $fileName): self
    {
        $root = realpath($directory);
        $file = false === $root ? false : $root.'/'.$fileName;
        if (false === $file || !is_file($file)) {
            throw new PluginRejected(sprintf('The plugin directory has no %s.', $fileName));
        }
        $size = filesize($file);
        $json = false === $size || $size > self::MAX_BYTES ? false : file_get_contents($file);
        if (false === $json) {
            throw new PluginRejected(sprintf('The %s of the plugin cannot be read or is too large.', $fileName));
        }

        return self::fromJson($json, $root);
    }

    /**
     * @param string $directory the plugin directory, absolute and resolved
     *
     * @throws PluginRejected
     */
    public static function fromJson(string $json, string $directory): self
    {
        try {
            $data = json_decode($json, true, 16, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new PluginRejected('The plugin manifest is not valid JSON.');
        }
        $manifest = self::object($data, 'the manifest');

        $format = $manifest['format'] ?? null;
        if (!is_int($format) || $format < 1) {
            throw new PluginRejected('The plugin manifest has no valid "format".');
        }
        if ($format > self::FORMAT) {
            throw new PluginRejected(sprintf('The plugin manifest has format %d, which needs a newer KCMS. This KCMS reads format %d.', $format, self::FORMAT));
        }
        if (array_key_exists('dependencies', $manifest)) {
            throw new PluginRejected('Plugins cannot depend on other plugins (ADR 009); remove "dependencies".');
        }
        self::onlyKeys($manifest, ['format', 'id', 'type', 'version', 'name', 'publisher', 'requires', 'backend', 'frontend'], 'the manifest');

        $id = self::string($manifest, 'id', 'the manifest');
        if (1 !== preg_match(self::ID, $id) || strlen($id) > self::MAX_ID_LENGTH) {
            throw new PluginRejected('The plugin ID must be lower case letters and digits, with single hyphens between words, and at most 32 characters.');
        }
        if ('plugin' !== ($manifest['type'] ?? null)) {
            throw new PluginRejected('The package is no plugin: "type" must be "plugin".');
        }
        $version = self::string($manifest, 'version', 'the manifest');
        if (1 !== preg_match(self::SEMVER, $version)) {
            throw new PluginRejected('The plugin version is no SemVer 2.0 version.');
        }

        $requires = self::object($manifest['requires'] ?? null, '"requires"');
        if (array_key_exists('plugins', $requires)) {
            throw new PluginRejected('Plugins cannot depend on other plugins (ADR 009); remove "requires.plugins".');
        }
        self::onlyKeys($requires, ['php', 'contract', 'extensions'], '"requires"');
        $extensions = $requires['extensions'] ?? [];
        if (!is_array($extensions) || !array_is_list($extensions)) {
            throw new PluginRejected('"requires.extensions" must be a list of extension names.');
        }
        foreach ($extensions as $extension) {
            if (!is_string($extension) || 1 !== preg_match('/^[A-Za-z][A-Za-z0-9_]*$/D', $extension)) {
                throw new PluginRejected('"requires.extensions" must be a list of extension names.');
            }
        }

        $namespace = self::PLUGIN_NAMESPACE.'\\'.self::studly($id).'\\';
        $backend = self::object($manifest['backend'] ?? null, '"backend"');
        self::onlyKeys($backend, ['entry', 'autoload', 'migrations'], '"backend"');
        $entry = self::className($backend, 'entry', '"backend"', $namespace);
        $autoload = self::directory($directory, self::string($backend, 'autoload', '"backend"'), 'backend/', '"backend.autoload"');

        $migrationsDirectory = null;
        $migrationsNamespace = null;
        if (array_key_exists('migrations', $backend)) {
            $migrations = self::object($backend['migrations'], '"backend.migrations"');
            self::onlyKeys($migrations, ['directory', 'namespace'], '"backend.migrations"');
            $migrationsDirectory = self::directory($directory, self::string($migrations, 'directory', '"backend.migrations"'), 'backend/', '"backend.migrations.directory"');
            $migrationsNamespace = self::className($migrations, 'namespace', '"backend.migrations"', $namespace);
        }

        $frontendEntry = null;
        if (array_key_exists('frontend', $manifest)) {
            $frontend = self::object($manifest['frontend'], '"frontend"');
            self::onlyKeys($frontend, ['entry'], '"frontend"');
            $frontendEntry = self::string($frontend, 'entry', '"frontend"');
            if (!self::isRelativePath($frontendEntry) || !str_ends_with($frontendEntry, '.js')) {
                throw new PluginRejected('"frontend.entry" must be a relative path of a .js file inside the frontend directory.');
            }
        }

        return new self(
            directory: $directory,
            id: $id,
            version: $version,
            name: self::text($manifest, 'name'),
            publisher: self::text($manifest, 'publisher'),
            phpConstraint: self::constraint($requires, 'php'),
            contractConstraint: self::constraint($requires, 'contract'),
            extensions: array_values(array_filter($extensions, is_string(...))),
            namespace: $namespace,
            entryClass: $entry,
            autoloadDirectory: $autoload,
            migrationsDirectory: $migrationsDirectory,
            migrationsNamespace: $migrationsNamespace,
            frontendEntry: $frontendEntry,
        );
    }

    /**
     * The PHP name part of a plugin ID: "member-gallery" becomes
     * "MemberGallery".
     */
    public static function studly(string $id): string
    {
        return implode('', array_map(ucfirst(...), explode('-', $id)));
    }

    /**
     * @return array<string, mixed>
     *
     * @throws PluginRejected
     */
    private static function object(mixed $value, string $where): array
    {
        if (!is_array($value) || (array_is_list($value) && [] !== $value)) {
            throw new PluginRejected(sprintf('%s must be a JSON object.', ucfirst($where)));
        }
        $object = [];
        foreach ($value as $key => $item) {
            $object[(string) $key] = $item;
        }

        return $object;
    }

    /**
     * @param array<string, mixed> $object
     * @param list<string>         $allowed
     *
     * @throws PluginRejected
     */
    private static function onlyKeys(array $object, array $allowed, string $where): void
    {
        foreach (array_keys($object) as $key) {
            if (!in_array($key, $allowed, true)) {
                throw new PluginRejected(sprintf('Unknown field "%s" in %s. This KCMS reads manifest format %d.', $key, $where, self::FORMAT));
            }
        }
    }

    /**
     * @param array<string, mixed> $object
     *
     * @throws PluginRejected
     */
    private static function string(array $object, string $key, string $where): string
    {
        $value = $object[$key] ?? null;
        if (!is_string($value) || '' === $value) {
            throw new PluginRejected(sprintf('%s needs the text field "%s".', ucfirst($where), $key));
        }

        return $value;
    }

    /**
     * @param array<string, mixed> $object
     *
     * @throws PluginRejected
     */
    private static function text(array $object, string $key): string
    {
        $value = self::string($object, $key, 'the manifest');
        if (mb_strlen($value) > self::MAX_TEXT_LENGTH || 1 === preg_match('/[\x00-\x1f\x7f]/', $value)) {
            throw new PluginRejected(sprintf('"%s" must be one line of at most %d characters.', $key, self::MAX_TEXT_LENGTH));
        }

        return $value;
    }

    /**
     * @param array<string, mixed> $object
     *
     * @throws PluginRejected
     */
    private static function constraint(array $object, string $key): string
    {
        $constraint = self::string($object, $key, '"requires"');

        try {
            new VersionParser()->parseConstraints($constraint);
        } catch (\UnexpectedValueException) {
            throw new PluginRejected(sprintf('"requires.%s" is no valid version constraint.', $key));
        }

        return $constraint;
    }

    /**
     * A class or namespace name inside the plugin's namespace.
     *
     * @param array<string, mixed> $object
     *
     * @throws PluginRejected
     */
    private static function className(array $object, string $key, string $where, string $namespace): string
    {
        $name = self::string($object, $key, $where);
        if (1 !== preg_match(self::CLASS_PATH, $name) || !str_starts_with($name, $namespace)) {
            throw new PluginRejected(sprintf('%s.%s must name a class or namespace in the plugin namespace %s.', trim($where, '"'), $key, rtrim($namespace, '\\')));
        }

        return $name;
    }

    /**
     * An existing directory inside the plugin directory, below a role
     * directory, resolved to an absolute path.
     *
     * @throws PluginRejected for an absolute path, "..", a backslash, a path outside the role directory, or one that leaves the plugin directory through a link
     */
    private static function directory(string $root, string $path, string $roleDirectory, string $field): string
    {
        if (!self::isRelativePath($path) || !str_starts_with($path, $roleDirectory)) {
            throw new PluginRejected(sprintf('%s must be a relative path inside the %s directory of the plugin.', $field, rtrim($roleDirectory, '/')));
        }
        $resolved = realpath($root.'/'.$path);
        if (false === $resolved || !is_dir($resolved) || !str_starts_with($resolved, rtrim($root, '/').'/')) {
            throw new PluginRejected(sprintf('%s does not name a directory inside the plugin.', $field));
        }

        return $resolved;
    }

    /**
     * Segments start with a letter, digit, "_", or "-", so "." and ".."
     * cannot occur; leading slashes and backslashes cannot either.
     */
    private static function isRelativePath(string $path): bool
    {
        return 1 === preg_match(self::RELATIVE_PATH, $path);
    }
}
