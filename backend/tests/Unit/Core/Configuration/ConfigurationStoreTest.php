<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Configuration;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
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

        $store->write('database', $values);

        self::assertSame($values, $store->read('database'));
    }

    public function testWriteCreatesTheDirectoryAndLeavesNoTemporaryFile(): void
    {
        new ConfigurationStore($this->directory)->write('instance', ['debug' => true]);

        self::assertSame(['instance.php'], array_values(array_diff(scandir($this->directory) ?: [], ['.', '..'])));
    }

    public function testWriteReplacesTheFile(): void
    {
        $store = new ConfigurationStore($this->directory);
        $store->write('instance', ['debug' => true, 'origins' => ['https://a.example']]);

        $store->write('instance', ['debug' => false]);

        self::assertSame(['debug' => false], $store->read('instance'));
    }

    public function testTheWrittenFileIsAPhpFileThatReturnsTheArray(): void
    {
        $values = ['password' => 'secret', 'list' => [1, 2.5, true, null]];
        new ConfigurationStore($this->directory)->write('database', $values);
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
        new ConfigurationStore($this->directory)->write('database', ['password' => 'secret']);

        $process = proc_open([PHP_BINARY, $this->directory.'/database.php'], [1 => ['pipe', 'w']], $pipes);
        self::assertIsResource($process);
        $output = stream_get_contents($pipes[1]);
        proc_close($process);

        self::assertSame('', $output);
    }

    public function testAMissingFileReadsAsNull(): void
    {
        self::assertNull(new ConfigurationStore($this->directory)->read('database'));
    }

    public function testDeleteRemovesTheFile(): void
    {
        $store = new ConfigurationStore($this->directory);
        $store->write('cache', ['generation' => 'a']);

        $store->delete('cache');

        self::assertNull($store->read('cache'));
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

        self::assertSame(
            ['origins' => ['https://verein.example'], 'debug' => true, 'logRetentionDays' => 30],
            new ConfigurationStore($this->directory)->read('instance'),
        );
    }

    #[DataProvider('filesThatAreNotConfiguration')]
    public function testFilesWithAnythingButALiteralAreRejected(string $source): void
    {
        mkdir($this->directory);
        file_put_contents($this->directory.'/instance.php', $source);

        $this->expectException(\UnexpectedValueException::class);

        new ConfigurationStore($this->directory)->read('instance');
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function filesThatAreNotConfiguration(): iterable
    {
        yield 'code instead of a literal' => ["<?php\nreturn ['a' => getenv('X')];\n"];

        yield 'string interpolation' => ["<?php\nreturn ['a' => \"{\$x}\"];\n"];

        yield 'code after the array' => ["<?php\nreturn [];\nexec('rm -rf /');\n"];

        yield 'object' => ["<?php\nreturn ['a' => \\Foo::__set_state([])];\n"];

        yield 'no return' => ["<?php\n\$x = [];\n"];

        yield 'unterminated string' => ["<?php\nreturn ['a' => 'b];\n"];
    }

    public function testValuesThatAreNotScalarsOrArraysAreRefused(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        new ConfigurationStore($this->directory)->write('instance', ['clock' => new \DateTimeImmutable()]);
    }

    public function testNamesThatAreNoPlainFileNamesAreRefused(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        new ConfigurationStore($this->directory)->write('../outside', []);
    }
}
