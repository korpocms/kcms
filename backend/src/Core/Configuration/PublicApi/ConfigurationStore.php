<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Configuration\Internal\AtomicFile;
use Kcms\Core\Configuration\Internal\DecodeConfigurationFailure;
use Kcms\Core\Configuration\Internal\PhpArrayCodec;
use Kcms\Core\Configuration\Internal\SyntaxError;
use Kcms\Core\Configuration\Internal\WriteFileFailure;
use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * Reads and writes the configuration files of one directory. Each file
 * is a PHP file named <name>.php that returns an array written with
 * var_export (ADR 019). Writes replace the file atomically.
 *
 * Names are fixed by the code that uses the store: a name that is no
 * plain lower-case file name is a bug.
 */
final readonly class ConfigurationStore
{
    public function __construct(private string $directory) {}

    /**
     * The values of the file; none if it does not exist.
     */
    #[\NoDiscard]
    public function read(string $name): ConfigurationLookup|ReadConfigurationFailure
    {
        $path = $this->path($name);
        if (!is_file($path)) {
            return new ConfigurationLookup(null);
        }
        $source = @file_get_contents($path);
        if (false === $source) {
            return ConfigurationFileError::Unreadable;
        }
        $values = PhpArrayCodec::decode($source);
        if ($values instanceof DecodeConfigurationFailure) {
            return new ConfigurationMalformed(self::syntaxError($values->error), $values->line);
        }

        return new ConfigurationLookup($values);
    }

    /**
     * Whether the file exists, readable or not.
     */
    public function exists(string $name): bool
    {
        return is_file($this->path($name));
    }

    /**
     * @param array<mixed> $values scalars, null, and arrays of them
     */
    #[\NoDiscard]
    public function write(string $name, array $values): ?WriteConfigurationFailure
    {
        return match (AtomicFile::write($this->path($name), PhpArrayCodec::encode($values))) {
            null => null,
            WriteFileFailure::DirectoryNotCreated => WriteConfigurationFailure::DirectoryNotCreated,
            WriteFileFailure::RandomnessUnavailable => WriteConfigurationFailure::RandomnessUnavailable,
            WriteFileFailure::TemporaryFileNotWritten => WriteConfigurationFailure::TemporaryFileNotWritten,
            WriteFileFailure::FileNotReplaced => WriteConfigurationFailure::FileNotReplaced,
        };
    }

    /**
     * Deletes the file; a file that does not exist is no failure.
     */
    #[\NoDiscard]
    public function delete(string $name): ?DeleteConfigurationFailure
    {
        $path = $this->path($name);

        return is_file($path) && !@unlink($path) ? DeleteConfigurationFailure::FileNotDeleted : null;
    }

    private static function syntaxError(SyntaxError $error): ConfigurationSyntaxError
    {
        return match ($error) {
            SyntaxError::MissingToken => ConfigurationSyntaxError::MissingToken,
            SyntaxError::CodeAfterArray => ConfigurationSyntaxError::CodeAfterArray,
            SyntaxError::InvalidKey => ConfigurationSyntaxError::InvalidKey,
            SyntaxError::UnterminatedString => ConfigurationSyntaxError::UnterminatedString,
            SyntaxError::VariableInString => ConfigurationSyntaxError::VariableInString,
            SyntaxError::InvalidValue => ConfigurationSyntaxError::InvalidValue,
        };
    }

    private function path(string $name): string
    {
        if (1 !== preg_match('/^[a-z][a-z0-9-]*$/', $name)) {
            throw new Unrecoverable(sprintf('Configuration names are lower-case file names, but "%s" is not.', $name));
        }

        return $this->directory.'/'.$name.'.php';
    }
}
