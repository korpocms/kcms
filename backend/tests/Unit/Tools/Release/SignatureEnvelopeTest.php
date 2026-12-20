<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\Release;

use Kcms\Tools\Release\IndexSignature;
use Kcms\Tools\Release\KeyCertificate;
use Kcms\Tools\Release\SignatureEnvelope;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class SignatureEnvelopeTest extends TestCase
{
    private const string INDEX = '{"format":1,"repository":"kcms","sequence":1,"packages":[]}'."\n";

    /** @var array{secret: string, public: string} */
    private array $root;

    /** @var array{secret: string, public: string} */
    private array $signing;

    private KeyCertificate $certificate;

    protected function setUp(): void
    {
        $this->root = IndexSignature::generateKeyPair();
        $this->signing = IndexSignature::generateKeyPair();
        $this->certificate = KeyCertificate::issue(2, $this->signing['public'], $this->root['secret']);
    }

    public function testEnvelopeVerifiesWithTheRootKey(): void
    {
        $envelope = SignatureEnvelope::fromJson(SignatureEnvelope::sign(self::INDEX, $this->certificate, $this->signing['secret'])->toJson());

        self::assertTrue($envelope->verify(self::INDEX, $this->root['public']));
        self::assertSame(2, $envelope->certificate->keyVersion);
    }

    public function testJsonHasTheDocumentedShape(): void
    {
        $json = SignatureEnvelope::sign(self::INDEX, $this->certificate, $this->signing['secret'])->toJson();
        $data = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($data);

        self::assertSame(['format', 'certificate', 'signature'], array_keys($data));
        self::assertSame(1, $data['format']);
        self::assertIsArray($data['certificate']);
        self::assertSame(['keyVersion', 'publicKey', 'signature'], array_keys($data['certificate']));
    }

    public function testATamperedIndexDoesNotVerify(): void
    {
        $envelope = SignatureEnvelope::sign(self::INDEX, $this->certificate, $this->signing['secret']);

        self::assertFalse($envelope->verify(str_replace('"sequence":1', '"sequence":2', self::INDEX), $this->root['public']));
    }

    public function testAnotherRootDoesNotVerify(): void
    {
        $envelope = SignatureEnvelope::sign(self::INDEX, $this->certificate, $this->signing['secret']);

        self::assertFalse($envelope->verify(self::INDEX, IndexSignature::generateKeyPair()['public']));
    }

    public function testAnUncertifiedSigningKeyIsRefused(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('does not match the public key in the certificate');

        SignatureEnvelope::sign(self::INDEX, $this->certificate, IndexSignature::generateKeyPair()['secret']);
    }

    #[DataProvider('malformedEnvelopes')]
    public function testFromJsonRejectsMalformedEnvelopes(string $json, string $message): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage($message);

        SignatureEnvelope::fromJson($json);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function malformedEnvelopes(): iterable
    {
        $root = IndexSignature::generateKeyPair();
        $signing = IndexSignature::generateKeyPair();
        $certificate = KeyCertificate::issue(1, $signing['public'], $root['secret'])->toArray();
        $signature = IndexSignature::sign(self::INDEX, $signing['secret']);
        $encode = static fn (array $data): string => json_encode($data, JSON_THROW_ON_ERROR);

        yield 'bare signature of the old format' => [$signature, 'not valid JSON'];

        yield 'format 2' => [$encode(['format' => 2, 'certificate' => $certificate, 'signature' => $signature]), 'format must be 1'];

        yield 'unknown field' => [$encode(['format' => 1, 'certificate' => $certificate, 'signature' => $signature, 'note' => 'x']), 'unknown fields: note'];

        yield 'missing certificate' => [$encode(['format' => 1, 'signature' => $signature]), 'missing: certificate'];

        yield 'short signature' => [$encode(['format' => 1, 'certificate' => $certificate, 'signature' => base64_encode('short')]), 'must be 64 bytes'];
    }
}
