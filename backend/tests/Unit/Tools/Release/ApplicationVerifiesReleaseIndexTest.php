<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\Release;

use Kcms\Features\Packages\Domain\Internal\IndexKeyVersionRollback;
use Kcms\Features\Packages\Domain\Internal\SignedIndexVerifier;
use Kcms\Features\Packages\Domain\Model\SourceTrust;
use Kcms\Features\Packages\Domain\Model\VerifiedIndex;
use Kcms\Tools\Release\IndexSignature;
use Kcms\Tools\Release\KeyCertificate;
use Kcms\Tools\Release\PackageEntry;
use Kcms\Tools\Release\RepositoryIndex;
use Kcms\Tools\Release\SignatureEnvelope;
use PHPUnit\Framework\TestCase;

/**
 * Cross-check: what the release tooling publishes, the application's
 * updater accepts, so both sides implement the same envelope format.
 *
 * @internal
 *
 * @coversNothing
 */
final class ApplicationVerifiesReleaseIndexTest extends TestCase
{
    private const string BIN = __DIR__.'/../../../../../tools/release/bin';

    private string $directory;

    protected function setUp(): void
    {
        $this->directory = sys_get_temp_dir().'/kcms-release-'.bin2hex(random_bytes(6));
        self::assertTrue(mkdir($this->directory));
    }

    protected function tearDown(): void
    {
        foreach (glob($this->directory.'/*') ?: [] as $file) {
            unlink($file);
        }
        rmdir($this->directory);
    }

    public function testIndexSignedWithTheCommandLineToolsIsAccepted(): void
    {
        $this->runTool('generate-key.php', '--role', 'root', '--out-dir', $this->directory);
        $this->runTool('generate-key.php', '--role', 'signing', '--out-dir', $this->directory);
        $certificate = $this->runTool('certify-key.php', '--root-key', $this->directory.'/root_key', '--public-key', $this->directory.'/signing_key.pub', '--key-version', '4');
        file_put_contents($this->directory.'/certificate.json', $certificate);
        file_put_contents($this->directory.'/entry.json', json_encode(
            (new PackageEntry('kcms-core', 'core', '1.2.0', ['php' => '>=8.5'], 'packages/kcms-core/kcms-core-1.2.0.zip', 10, str_repeat('ef', 32), ['0.1.0']))->toArray(),
            JSON_THROW_ON_ERROR,
        ));
        $index = $this->runTool('build-index.php', '--records', $this->directory.'/records', '--add', $this->directory.'/entry.json', '--sequence', '9', '--repository', 'kcms-official', '--expires', '2027-01-14T00:00:00Z');
        file_put_contents($this->directory.'/index.json', $index);
        $this->runTool('sign-index.php', '--key', $this->directory.'/signing_key', '--certificate', $this->directory.'/certificate.json', $this->directory.'/index.json');

        $verified = (new SignedIndexVerifier())->verify(
            (string) file_get_contents($this->directory.'/index.json'),
            (string) file_get_contents($this->directory.'/index.json.sig'),
            new SourceTrust(trim((string) file_get_contents($this->directory.'/root_key.pub'))),
            'kcms-official',
            new \DateTimeImmutable('2027-01-07T00:00:00Z'),
        );
        self::assertInstanceOf(VerifiedIndex::class, $verified);

        self::assertSame(9, $verified->trust->highestSequence);
        self::assertSame(4, $verified->trust->highestKeyVersion);
        self::assertSame(['0.1.0'], $verified->packages[0]->providedContracts);
    }

    public function testRotationRevokesTheLeakedSigningKey(): void
    {
        $root = IndexSignature::generateKeyPair();
        $leaked = IndexSignature::generateKeyPair();
        $rotated = IndexSignature::generateKeyPair();
        $verifier = new SignedIndexVerifier();
        $now = new \DateTimeImmutable('2027-01-01T00:00:00Z');

        $first = $this->signedIndex(1, $leaked, KeyCertificate::issue(1, $leaked['public'], $root['secret']));
        $accepted = $verifier->verify($first['index'], $first['envelope'], new SourceTrust($root['public']), 'kcms-official', $now);
        self::assertInstanceOf(VerifiedIndex::class, $accepted);

        $second = $this->signedIndex(2, $rotated, KeyCertificate::issue(2, $rotated['public'], $root['secret']));
        $accepted = $verifier->verify($second['index'], $second['envelope'], $accepted->trust, 'kcms-official', $now);
        self::assertInstanceOf(VerifiedIndex::class, $accepted);

        $forged = $this->signedIndex(3, $leaked, KeyCertificate::issue(1, $leaked['public'], $root['secret']));

        self::assertEquals(
            new IndexKeyVersionRollback(1, 2),
            $verifier->verify($forged['index'], $forged['envelope'], $accepted->trust, 'kcms-official', $now),
            'An index signed with the replaced key was accepted.',
        );
    }

    /**
     * @param array{secret: string, public: string} $signingKey
     *
     * @return array{index: string, envelope: string}
     */
    private function signedIndex(int $sequence, array $signingKey, KeyCertificate $certificate): array
    {
        $entry = new PackageEntry('example', 'plugin', '1.0.'.$sequence, ['contract' => '^0.1'], 'packages/example/example.zip', 1, str_repeat('0', 64));
        $index = (new RepositoryIndex('kcms-official', $sequence, [$entry]))->toJson();

        return ['index' => $index, 'envelope' => SignatureEnvelope::sign($index, $certificate, $signingKey['secret'])->toJson()];
    }

    private function runTool(string $script, string ...$arguments): string
    {
        $command = [PHP_BINARY, self::BIN.'/'.$script, ...array_values($arguments)];
        $process = proc_open($command, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        self::assertIsResource($process);
        $output = (string) stream_get_contents($pipes[1]);
        $errors = (string) stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);

        self::assertSame(0, proc_close($process), $script.': '.$errors);

        return $output;
    }
}
