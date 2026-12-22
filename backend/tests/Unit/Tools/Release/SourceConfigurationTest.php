<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\Release;

use Kcms\Core\Configuration\PublicApi\ConfigurationLookup;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Features\Packages\DataAccess\SqlSourceStore;
use Kcms\Tools\Release\IndexSignature;
use Kcms\Tools\Release\SourceConfiguration;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Cross-check: the repositories.php that the install zip ships is the
 * file the application reads its package sources from.
 *
 * @internal
 *
 * @coversNothing
 */
final class SourceConfigurationTest extends TestCase
{
    private const string BIN = __DIR__.'/../../../../../tools/release/bin';

    private const string URL = 'https://korpocms.github.io/kcms/';

    private string $directory;

    private string $rootKey;

    protected function setUp(): void
    {
        $this->directory = sys_get_temp_dir().'/kcms-source-'.bin2hex(random_bytes(6));
        self::assertTrue(mkdir($this->directory));
        $this->rootKey = IndexSignature::generateKeyPair()['public'];
    }

    protected function tearDown(): void
    {
        foreach (glob($this->directory.'/*') ?: [] as $file) {
            unlink($file);
        }
        rmdir($this->directory);
    }

    public function testTheApplicationReadsTheSourceFromTheFile(): void
    {
        $file = $this->directory.'/'.SqlSourceStore::CONFIGURATION.'.php';
        file_put_contents($file, new SourceConfiguration(self::URL, 'kcms-official', $this->rootKey)->toPhpFile());

        $expected = ['sources' => [[
            'url' => self::URL,
            'repository' => 'kcms-official',
            'rootPublicKey' => $this->rootKey,
            'official' => true,
        ]]];
        self::assertEquals(new ConfigurationLookup($expected), new ConfigurationStore($this->directory)->read(SqlSourceStore::CONFIGURATION), 'The application parses the file without running it.');
        self::assertSame($expected, require $file, 'Run by PHP, the file returns the same array.');
    }

    public function testRequestedOverHttpTheFileOutputsNothing(): void
    {
        $file = $this->directory.'/repositories.php';
        file_put_contents($file, new SourceConfiguration(self::URL, 'kcms-official', $this->rootKey)->toPhpFile());

        ob_start();

        require $file;
        self::assertSame('', ob_get_clean());
    }

    public function testTheKeyOfAKeyFileIsTrimmed(): void
    {
        self::assertSame($this->rootKey, new SourceConfiguration(self::URL, 'kcms-official', $this->rootKey."\n")->rootPublicKey);
    }

    #[DataProvider('invalidInputs')]
    public function testInvalidInputIsRejected(string $url, string $repository, ?string $rootKey, string $message): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage($message);

        new SourceConfiguration($url, $repository, $rootKey ?? $this->rootKey);
    }

    /**
     * @return iterable<string, array{string, string, ?string, string}>
     */
    public static function invalidInputs(): iterable
    {
        yield 'plain http' => ['http://example.org/kcms/', 'kcms-official', null, 'must be an https URL'];

        yield 'no trailing slash' => ['https://example.org/kcms', 'kcms-official', null, 'ends in "/"'];

        yield 'query' => ['https://example.org/kcms/?a=1', 'kcms-official', null, 'must be an https URL'];

        yield 'credentials' => ['https://user:secret@example.org/', 'kcms-official', null, 'without credentials'];

        yield 'no host' => ['https:///kcms/', 'kcms-official', null, 'must be an https URL'];

        yield 'empty repository' => [self::URL, '', null, 'Repository name ""'];

        yield 'repository with quote' => [self::URL, "kcms'official", null, 'Repository name'];

        yield 'uppercase repository' => [self::URL, 'KCMS', null, 'Repository name'];

        yield 'key not Base64' => [self::URL, 'kcms-official', 'not base64!', 'not valid Base64'];

        yield 'key too short' => [self::URL, 'kcms-official', base64_encode('short'), 'must be 32 bytes'];

        yield 'secret key' => [self::URL, 'kcms-official', base64_encode(str_repeat('a', 64)), 'must be 32 bytes'];

        yield 'key without padding' => [self::URL, 'kcms-official', rtrim(base64_encode(str_repeat('a', 32)), '='), 'canonical Base64'];
    }

    public function testTheCommandPrintsTheFile(): void
    {
        $keyFile = $this->directory.'/root_key.pub';
        file_put_contents($keyFile, $this->rootKey."\n");

        [$status, $output, $error] = self::runCommand('--url', self::URL, '--repository', 'kcms-official', '--root-key', $keyFile);

        self::assertSame(0, $status, $error);
        self::assertSame(new SourceConfiguration(self::URL, 'kcms-official', $this->rootKey)->toPhpFile(), $output);
    }

    public function testTheCommandRejectsAnInvalidUrl(): void
    {
        $keyFile = $this->directory.'/root_key.pub';
        file_put_contents($keyFile, $this->rootKey."\n");

        [$status, $output, $error] = self::runCommand('--url', 'http://example.org/', '--repository', 'kcms-official', '--root-key', $keyFile);

        self::assertSame(1, $status);
        self::assertSame('', $output);
        self::assertStringContainsString('must be an https URL', $error);
    }

    /**
     * @return array{int, string, string}
     */
    private static function runCommand(string ...$arguments): array
    {
        $process = proc_open([PHP_BINARY, self::BIN.'/write-source-config.php', ...array_values($arguments)], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        self::assertIsResource($process);
        $output = (string) stream_get_contents($pipes[1]);
        $error = (string) stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);

        return [proc_close($process), $output, $error];
    }
}
