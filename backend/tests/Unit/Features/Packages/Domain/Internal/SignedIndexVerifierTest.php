<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Internal\SignedIndexVerifier;
use Kcms\Features\Packages\Domain\Model\IndexRejected;
use Kcms\Features\Packages\Domain\Model\IndexRejection;
use Kcms\Features\Packages\Domain\Model\SourceTrust;
use Kcms\Features\Packages\Domain\Model\VerifiedIndex;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class SignedIndexVerifierTest extends TestCase
{
    private const string REPOSITORY = 'kcms-official';

    private const string NOW = '2027-01-01T12:00:00Z';

    /** @var non-empty-string */
    private string $rootSecret;

    private string $rootPublic;

    /** @var non-empty-string */
    private string $signingSecret;

    private string $signingPublic;

    private ?IndexRejection $expectedReason = null;

    protected function setUp(): void
    {
        [$this->rootSecret, $this->rootPublic] = self::keyPair();
        [$this->signingSecret, $this->signingPublic] = self::keyPair();
    }

    public function testValidIndexIsAcceptedWithTheNewTrustState(): void
    {
        $index = self::index(['sequence' => 12, 'expires' => '2027-01-14T00:00:00Z']);

        $verified = $this->verify($index, $this->envelope($index, keyVersion: 3), new SourceTrust(base64_encode($this->rootPublic), 11, 2));

        self::assertSame(self::REPOSITORY, $verified->repository);
        self::assertSame(12, $verified->sequence);
        self::assertSame(3, $verified->keyVersion);
        self::assertEquals(new \DateTimeImmutable('2027-01-14T00:00:00Z'), $verified->expires);
        self::assertEquals(new SourceTrust(base64_encode($this->rootPublic), 12, 3), $verified->trust);
        // The plugin entry is checked, then left out: plugins are deferred.
        self::assertCount(1, $verified->packages);
        self::assertSame('kcms-core', $verified->packages[0]->id);
        self::assertSame(['php' => '>=8.5'], $verified->packages[0]->requires);
        self::assertSame(['0.1.0'], $verified->packages[0]->providedContracts);
    }

    public function testTheSameIndexMayBeReadAgain(): void
    {
        $index = self::index(['sequence' => 5]);

        $verified = $this->verify($index, $this->envelope($index, keyVersion: 2), new SourceTrust(base64_encode($this->rootPublic), 5, 2));

        self::assertSame(5, $verified->trust->highestSequence);
    }

    public function testTamperedIndexByteIsRejected(): void
    {
        $index = self::index();
        $envelope = $this->envelope($index);
        $tampered = str_replace('"size": 1024', '"size": 1025', $index);
        self::assertNotSame($index, $tampered);

        $this->expectRejection(IndexRejection::InvalidSignature);

        $this->verify($tampered, $envelope);
    }

    public function testTamperedCertificateIsRejected(): void
    {
        $index = self::index();
        $envelope = json_decode($this->envelope($index, keyVersion: 1), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($envelope);
        self::assertIsArray($envelope['certificate']);
        $envelope['certificate']['keyVersion'] = 9;

        $this->expectRejection(IndexRejection::InvalidCertificate);

        $this->verify($index, json_encode($envelope, JSON_THROW_ON_ERROR));
    }

    public function testCertificateFromAnotherRootIsRejected(): void
    {
        $index = self::index();
        [, $otherRoot] = self::keyPair();

        $this->expectRejection(IndexRejection::InvalidCertificate);

        $this->verify($index, $this->envelope($index), new SourceTrust(base64_encode($otherRoot)));
    }

    public function testUncertifiedSigningKeyIsRejected(): void
    {
        $index = self::index();
        [$otherSecret] = self::keyPair();
        $envelope = json_decode($this->envelope($index), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($envelope);
        $envelope['signature'] = base64_encode(sodium_crypto_sign_detached($index, $otherSecret));

        $this->expectRejection(IndexRejection::InvalidSignature);

        $this->verify($index, json_encode($envelope, JSON_THROW_ON_ERROR));
    }

    public function testLowerKeyVersionIsRejected(): void
    {
        $index = self::index();

        $this->expectRejection(IndexRejection::KeyVersionRollback);

        $this->verify($index, $this->envelope($index, keyVersion: 2), new SourceTrust(base64_encode($this->rootPublic), 0, 3));
    }

    public function testLowerSequenceIsRejected(): void
    {
        $index = self::index(['sequence' => 6]);

        $this->expectRejection(IndexRejection::SequenceRollback);

        $this->verify($index, $this->envelope($index), new SourceTrust(base64_encode($this->rootPublic), 7, 0));
    }

    public function testExpiredIndexIsRejected(): void
    {
        $index = self::index(['expires' => '2027-01-01T11:59:59Z']);

        $this->expectRejection(IndexRejection::Expired);

        $this->verify($index, $this->envelope($index));
    }

    public function testIndexIsAcceptedUntilTheMomentItExpires(): void
    {
        $index = self::index(['expires' => self::NOW]);

        self::assertNotNull($this->verify($index, $this->envelope($index))->expires);
    }

    public function testWrongRepositoryIsRejected(): void
    {
        $index = self::index(['repository' => 'someone-else']);

        $this->expectRejection(IndexRejection::RepositoryMismatch);

        $this->verify($index, $this->envelope($index));
    }

    public function testInvalidTrustedRootKeyIsRejected(): void
    {
        $index = self::index();

        $this->expectRejection(IndexRejection::InvalidTrustedRootKey);

        $this->verify($index, $this->envelope($index), new SourceTrust('not a key'));
    }

    /**
     * @param \Closure(array<mixed>): array<mixed> $change
     */
    #[DataProvider('malformedEnvelopes')]
    public function testMalformedEnvelopeIsRejected(\Closure $change, IndexRejection $reason): void
    {
        $index = self::index();
        $envelope = json_decode($this->envelope($index), true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($envelope);
        $this->expectRejection($reason);

        $this->verify($index, json_encode($change($envelope), JSON_THROW_ON_ERROR));
    }

    /**
     * @return iterable<string, array{\Closure(array<mixed>): array<mixed>, IndexRejection}>
     */
    public static function malformedEnvelopes(): iterable
    {
        yield 'format 2' => [static fn (array $e): array => ['format' => 2] + $e, IndexRejection::UnsupportedEnvelopeFormat];

        yield 'format as string' => [static fn (array $e): array => ['format' => '1'] + $e, IndexRejection::UnsupportedEnvelopeFormat];

        yield 'unknown field' => [static fn (array $e): array => $e + ['expires' => 'never'], IndexRejection::MalformedEnvelope];

        yield 'missing certificate' => [static fn (array $e): array => array_diff_key($e, ['certificate' => true]), IndexRejection::MalformedEnvelope];

        yield 'certificate as list' => [static fn (array $e): array => ['certificate' => [1, 2, 3]] + $e, IndexRejection::MalformedEnvelope];

        yield 'unknown certificate field' => [static fn (array $e): array => ['certificate' => (array) $e['certificate'] + ['note' => 'x']] + $e, IndexRejection::MalformedEnvelope];

        yield 'zero key version' => [static fn (array $e): array => ['certificate' => ['keyVersion' => 0] + (array) $e['certificate']] + $e, IndexRejection::MalformedEnvelope];

        yield 'short signature' => [static fn (array $e): array => ['signature' => base64_encode('short')] + $e, IndexRejection::MalformedEnvelope];

        yield 'signature with trailing newline' => [static fn (array $e): array => ['signature' => (is_string($e['signature'] ?? null) ? $e['signature'] : '')."\n"] + $e, IndexRejection::MalformedEnvelope];

        yield 'long public key' => [static fn (array $e): array => ['certificate' => ['publicKey' => base64_encode(str_repeat('k', 33))] + (array) $e['certificate']] + $e, IndexRejection::MalformedEnvelope];
    }

    #[DataProvider('unparsableEnvelopes')]
    public function testUnparsableEnvelopeIsRejected(string $envelope): void
    {
        $this->expectRejection(IndexRejection::MalformedEnvelope);

        $this->verify(self::index(), $envelope);
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function unparsableEnvelopes(): iterable
    {
        yield 'bare Base64 signature' => [base64_encode(str_repeat('s', 64))];

        yield 'empty' => [''];

        yield 'list' => ['[1]'];

        yield 'too deep' => ['{"format":1,"certificate":{"keyVersion":{"a":1}},"signature":""}'];

        yield 'too large' => [str_repeat(' ', 5000).'{}'];
    }

    /**
     * @param array<string, mixed> $override
     */
    #[DataProvider('malformedIndexes')]
    public function testMalformedSignedIndexIsRejected(array $override, IndexRejection $reason): void
    {
        $index = self::index($override);

        $this->expectRejection($reason);

        $this->verify($index, $this->envelope($index));
    }

    /**
     * @return iterable<string, array{array<string, mixed>, IndexRejection}>
     */
    public static function malformedIndexes(): iterable
    {
        $entry = self::plugin();

        yield 'format 2' => [['format' => 2], IndexRejection::UnsupportedIndexFormat];

        yield 'unknown field' => [['mirror' => 'https://example.org'], IndexRejection::MalformedIndex];

        yield 'zero sequence' => [['sequence' => 0], IndexRejection::MalformedIndex];

        yield 'string sequence' => [['sequence' => '5'], IndexRejection::MalformedIndex];

        yield 'expiry with offset' => [['expires' => '2027-01-14T00:00:00+01:00'], IndexRejection::MalformedIndex];

        yield 'packages as object' => [['packages' => ['a' => $entry]], IndexRejection::MalformedIndex];

        yield 'absolute location' => [['packages' => [['location' => '/etc/passwd'] + $entry]], IndexRejection::MalformedIndex];

        yield 'dot-dot location' => [['packages' => [['location' => 'packages/../../x.zip'] + $entry]], IndexRejection::MalformedIndex];

        yield 'url location' => [['packages' => [['location' => 'https://evil.example/x.zip'] + $entry]], IndexRejection::MalformedIndex];

        yield 'zero size' => [['packages' => [['size' => 0] + $entry]], IndexRejection::MalformedIndex];

        yield 'uppercase digest' => [['packages' => [['sha256' => strtoupper(str_repeat('ab', 32))] + $entry]], IndexRejection::MalformedIndex];

        yield 'invalid version' => [['packages' => [['version' => '1.0'] + $entry]], IndexRejection::MalformedIndex];

        yield 'unknown type' => [['packages' => [['type' => 'theme'] + $entry]], IndexRejection::MalformedIndex];

        yield 'unknown entry field' => [['packages' => [$entry + ['signature' => 'x']]], IndexRejection::MalformedIndex];

        yield 'missing digest' => [['packages' => [array_diff_key($entry, ['sha256' => true])]], IndexRejection::MalformedIndex];

        yield 'requires as list' => [['packages' => [['requires' => ['>=8.5']] + $entry]], IndexRejection::MalformedIndex];

        yield 'plugin providing contracts' => [['packages' => [$entry + ['provides' => ['contracts' => ['0.1.0']]]]], IndexRejection::MalformedIndex];

        $core = self::core();

        yield 'duplicate version' => [['packages' => [$core, ['version' => '1.2.0+build'] + $core]], IndexRejection::MalformedIndex];
    }

    public function testInvalidJsonIndexIsRejectedAfterTheSignatureCheck(): void
    {
        $index = '{"format": 1,';

        $this->expectRejection(IndexRejection::MalformedIndex);

        $this->verify($index, $this->envelope($index));
    }

    public function testInvalidJsonIndexWithoutValidSignatureIsNeverParsed(): void
    {
        $envelope = $this->envelope(self::index());

        $this->expectRejection(IndexRejection::InvalidSignature);

        $this->verify('{"format": 1,', $envelope);
    }

    private function verify(string $index, string $envelope, ?SourceTrust $trust = null): VerifiedIndex
    {
        try {
            return (new SignedIndexVerifier())->verify(
                $index,
                $envelope,
                $trust ?? new SourceTrust(base64_encode($this->rootPublic)),
                self::REPOSITORY,
                new \DateTimeImmutable(self::NOW),
            );
        } catch (IndexRejected $rejected) {
            self::assertSame($this->expectedReason, $rejected->reason, $rejected->getMessage());

            throw $rejected;
        }
    }

    private function envelope(string $index, int $keyVersion = 1): string
    {
        $publicKey = base64_encode($this->signingPublic);

        return json_encode([
            'format' => 1,
            'certificate' => [
                'keyVersion' => $keyVersion,
                'publicKey' => $publicKey,
                'signature' => base64_encode(sodium_crypto_sign_detached("kcms-signing-key\n{$keyVersion}\n{$publicKey}", $this->rootSecret)),
            ],
            'signature' => base64_encode(sodium_crypto_sign_detached($index, $this->signingSecret)),
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n";
    }

    private function expectRejection(IndexRejection $reason): void
    {
        $this->expectedReason = $reason;
        $this->expectException(IndexRejected::class);
    }

    /**
     * @param array<string, mixed> $override
     */
    private static function index(array $override = []): string
    {
        $index = $override + [
            'format' => 1,
            'repository' => self::REPOSITORY,
            'sequence' => 1,
            'packages' => [
                self::plugin(),
                self::core(),
            ],
        ];
        if (is_array($index['packages'])) {
            // JSON objects for requirements, as the release tooling writes them.
            $index['packages'] = array_map(
                static fn (mixed $package): mixed => is_array($package) && is_array($package['requires'] ?? null) && !array_is_list($package['requires'])
                    ? ['requires' => (object) $package['requires']] + $package
                    : $package,
                $index['packages'],
            );
        }

        return json_encode($index, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n";
    }

    /**
     * @return array<string, mixed>
     */
    private static function core(): array
    {
        return [
            'id' => 'kcms-core',
            'type' => 'core',
            'version' => '1.2.0',
            'requires' => ['php' => '>=8.5'],
            'location' => 'packages/kcms-core/kcms-core-1.2.0.zip',
            'size' => 4096,
            'sha256' => str_repeat('cd', 32),
            'provides' => ['contracts' => ['0.1.0']],
        ];
    }

    /**
     * An entry of the type plugin, which the index format knows and this
     * application skips.
     *
     * @return array<string, mixed>
     */
    private static function plugin(): array
    {
        return [
            'id' => 'example',
            'type' => 'plugin',
            'version' => '1.0.0',
            'requires' => ['php' => '>=8.5', 'contract' => '^0.1'],
            'location' => 'packages/example/example-1.0.0.zip',
            'size' => 1024,
            'sha256' => str_repeat('ab', 32),
        ];
    }

    /**
     * @return array{non-empty-string, non-empty-string} secret and public key
     */
    private static function keyPair(): array
    {
        $keyPair = sodium_crypto_sign_keypair();
        $secret = sodium_crypto_sign_secretkey($keyPair);
        $public = sodium_crypto_sign_publickey($keyPair);

        return [$secret, $public];
    }
}
