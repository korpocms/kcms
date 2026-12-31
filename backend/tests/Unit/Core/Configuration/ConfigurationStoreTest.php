<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Configuration;

use Kcms\Core\Configuration\PublicApi\ConfigurationLookup;
use Kcms\Core\Configuration\PublicApi\ConfigurationMalformed;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\ConfigurationSyntaxError;
use Kcms\Core\Configuration\PublicApi\WriteConfigurationFailure;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class ConfigurationStoreTest extends TestCase
{
    private TemporaryDirectory $temporary;

    private string $directory;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
        $this->directory = $this->temporary->path;
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testWrittenValuesAreReadBack(): void
    {
        $values = [
            'host' => 'db.example',
            'port' => 3306,
            'password' => "it's a \\ secret\n",
            'ratio' => 0.25,
            'debug' => false,
            'none' => null,
            'origins' => ['https://verein.example', 'https://www.verein.example'],
            'nested' => ['deeper' => ['value' => -12]],
            7 => 'numeric key',
        ];
        $store = new ConfigurationStore($this->directory);

        self::assertNull($store->write('database', $values));

        self::assertEquals(new ConfigurationLookup($values), $store->read('database'));
    }

    public function testWriteCreatesTheDirectoryAndLeavesNoTemporaryFile(): void
    {
        self::assertNull(new ConfigurationStore($this->directory)->write('instance', ['debug' => true]));

        self::assertSame(['instance.php'], array_values(array_diff(scandir($this->directory) ?: [], ['.', '..'])));
    }

    public function testWriteReplacesTheFile(): void
    {
        $store = new ConfigurationStore($this->directory);
        self::assertNull($store->write('instance', ['debug' => true, 'origins' => ['https://a.example']]));

        self::assertNull($store->write('instance', ['debug' => false]));

        self::assertEquals(new ConfigurationLookup(['debug' => false]), $store->read('instance'));
    }

    public function testTheWrittenFileIsAPhpFileThatReturnsTheArray(): void
    {
        $values = ['password' => 'secret', 'list' => [1, 2.5, true, null]];
        self::assertNull(new ConfigurationStore($this->directory)->write('database', $values));
        $path = $this->directory.'/database.php';

        $process = proc_open([PHP_BINARY, '-r', 'var_export(require $argv[1]);', $path], [1 => ['pipe', 'w']], $pipes);
        self::assertIsResource($process);
        $output = stream_get_contents($pipes[1]);
        proc_close($process);

        self::assertSame(var_export($values, true), $output);
        self::assertStringStartsWith('<?php', (string) file_get_contents($path));
    }

    public function testRunningTheFileOutputsNothing(): void
    {
        self::assertNull(new ConfigurationStore($this->directory)->write('database', ['password' => 'secret']));

        $process = proc_open([PHP_BINARY, $this->directory.'/database.php'], [1 => ['pipe', 'w']], $pipes);
        self::assertIsResource($process);
        $output = stream_get_contents($pipes[1]);
        proc_close($process);

        self::assertSame('', $output);
    }

    public function testAMissingFileReadsAsNull(): void
    {
        self::assertEquals(new ConfigurationLookup(null), new ConfigurationStore($this->directory)->read('database'));
    }

    public function testDeleteRemovesTheFile(): void
    {
        $store = new ConfigurationStore($this->directory);
        self::assertFalse($store->exists('cache'));
        self::assertNull($store->write('cache', ['generation' => 'a']));
        self::assertTrue($store->exists('cache'));

        self::assertNull($store->delete('cache'));

        self::assertFalse($store->exists('cache'));
        self::assertEquals(new ConfigurationLookup(null), $store->read('cache'));
    }

    public function testFilesEditedByHandAreRead(): void
    {
        mkdir($this->directory);
        file_put_contents($this->directory.'/instance.php', <<<'PHP'
            <?php

            declare(strict_types=1);

            # Edited through FTP
            return [
                'origins' => ["https://verein.example"], // the main site
                /* debugging */ 'debug' => TRUE,
                'logRetentionDays' => 30,
            ];

            PHP);

        self::assertEquals(
            new ConfigurationLookup(['origins' => ['https://verein.example'], 'debug' => true, 'logRetentionDays' => 30]),
            new ConfigurationStore($this->directory)->read('instance'),
        );
    }

    #[DataProvider('filesThatAreNotConfiguration')]
    public function testFilesWithAnythingButALiteralAreRejected(string $source, ConfigurationMalformed $expected): void
    {
        mkdir($this->directory);
        file_put_contents($this->directory.'/instance.php', $source);

        self::assertEquals($expected, new ConfigurationStore($this->directory)->read('instance'));
    }

    /**
     * @return iterable<string, array{string, ConfigurationMalformed}>
     */
    public static function filesThatAreNotConfiguration(): iterable
    {
        yield 'code instead of a literal' => ["<?php\nreturn ['a' => getenv('X')];\n", new ConfigurationMalformed(ConfigurationSyntaxError::InvalidValue, 2)];

        yield 'string interpolation' => ["<?php\nreturn ['a' => \"{\$x}\"];\n", new ConfigurationMalformed(ConfigurationSyntaxError::VariableInString, 2)];

        yield 'code after the array' => ["<?php\nreturn [];\nexec('rm -rf /');\n", new ConfigurationMalformed(ConfigurationSyntaxError::CodeAfterArray, 3)];

        yield 'object' => ["<?php\nreturn [\n'a' => \\Foo::__set_state([])];\n", new ConfigurationMalformed(ConfigurationSyntaxError::InvalidValue, 3)];

        yield 'no return' => ["<?php\n\$x = [];\n", new ConfigurationMalformed(ConfigurationSyntaxError::MissingToken, 2)];

        yield 'unterminated string' => ["<?php\nreturn ['a' => 'b];\n", new ConfigurationMalformed(ConfigurationSyntaxError::UnterminatedString, 3)];

        yield 'array as key' => ["<?php\nreturn [[] => 1];\n", new ConfigurationMalformed(ConfigurationSyntaxError::InvalidKey, 2)];

        yield 'no php tag' => ['not a configuration file', new ConfigurationMalformed(ConfigurationSyntaxError::MissingToken, 1)];
    }

    public function testADirectoryThatCannotBeCreatedIsReported(): void
    {
        mkdir($this->directory);
        file_put_contents($this->directory.'/config', '');

        self::assertSame(WriteConfigurationFailure::DirectoryNotCreated, new ConfigurationStore($this->directory.'/config')->write('instance', []));
    }

    public function testAFileThatCannotBeReplacedIsReported(): void
    {
        mkdir($this->directory.'/instance.php', 0o777, true);
        file_put_contents($this->directory.'/instance.php/keep', '');

        self::assertSame(WriteConfigurationFailure::FileNotReplaced, new ConfigurationStore($this->directory)->write('instance', []));
        self::assertSame(['instance.php'], array_values(array_diff(scandir($this->directory) ?: [], ['.', '..'])), 'The temporary file is removed.');
    }

    public function testValuesThatAreNotScalarsOrArraysAreABug(): void
    {
        $this->expectException(Unrecoverable::class);

        (void) new ConfigurationStore($this->directory)->write('instance', ['clock' => new \DateTimeImmutable()]);
    }

    public function testNonFiniteNumbersAreABug(): void
    {
        $this->expectException(Unrecoverable::class);

        (void) new ConfigurationStore($this->directory)->write('instance', ['ratio' => NAN]);
    }

    public function testNamesThatAreNoPlainFileNamesAreABug(): void
    {
        $this->expectException(Unrecoverable::class);

        (void) new ConfigurationStore($this->directory)->write('../outside', []);
    }
}
