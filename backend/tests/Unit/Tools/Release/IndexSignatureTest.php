<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\Release;

use Kcms\Tools\Release\IndexSignature;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class IndexSignatureTest extends TestCase
{
    private const string INDEX = '{"sequence":"2026-12-19T00:00:00Z","packages":[]}'."\n";

    public function testSignatureOverIndexVerifies(): void
    {
        $keyPair = IndexSignature::generateKeyPair();

        $signature = IndexSignature::sign(self::INDEX, $keyPair['secret']);

        self::assertTrue(IndexSignature::verify(self::INDEX, $signature, $keyPair['public']));
    }

    public function testOneChangedIndexByteFailsVerification(): void
    {
        $keyPair = IndexSignature::generateKeyPair();
        $signature = IndexSignature::sign(self::INDEX, $keyPair['secret']);

        $tampered = self::INDEX;
        $tampered[5] = \chr(\ord($tampered[5]) ^ 0x01);

        self::assertFalse(IndexSignature::verify($tampered, $signature, $keyPair['public']));
    }

    public function testSignatureFromAnotherKeyFailsVerification(): void
    {
        $trusted = IndexSignature::generateKeyPair();
        $other = IndexSignature::generateKeyPair();

        $signature = IndexSignature::sign(self::INDEX, $other['secret']);

        self::assertFalse(IndexSignature::verify(self::INDEX, $signature, $trusted['public']));
    }

    public function testTrailingNewlinesInKeysAndSignatureAreAccepted(): void
    {
        $keyPair = IndexSignature::generateKeyPair();

        $signature = IndexSignature::sign(self::INDEX, $keyPair['secret']."\n");

        self::assertTrue(IndexSignature::verify(self::INDEX, $signature."\n", $keyPair['public']."\r\n"));
    }

    #[DataProvider('provideMalformedSecretKeyCases')]
    public function testMalformedSecretKeyIsRejected(string $secretKey): void
    {
        $this->expectException(\InvalidArgumentException::class);

        IndexSignature::sign(self::INDEX, $secretKey);
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function provideMalformedSecretKeyCases(): iterable
    {
        yield 'invalid Base64' => ['not*base64!'];

        yield 'public key instead of secret key' => [IndexSignature::generateKeyPair()['public']];
    }

    #[DataProvider('provideMalformedVerificationInputCases')]
    public function testMalformedVerificationInputIsRejected(string $signature, string $publicKey): void
    {
        $this->expectException(\InvalidArgumentException::class);

        IndexSignature::verify(self::INDEX, $signature, $publicKey);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function provideMalformedVerificationInputCases(): iterable
    {
        $keyPair = IndexSignature::generateKeyPair();
        $signature = IndexSignature::sign(self::INDEX, $keyPair['secret']);

        yield 'invalid Base64 signature' => ['%%%', $keyPair['public']];

        yield 'short signature' => [base64_encode('short'), $keyPair['public']];

        yield 'invalid Base64 public key' => [$signature, '%%%'];

        yield 'secret key instead of public key' => [$signature, $keyPair['secret']];
    }

    public function testErrorMessageDoesNotContainKeyMaterial(): void
    {
        $publicKey = IndexSignature::generateKeyPair()['public'];

        try {
            IndexSignature::sign(self::INDEX, $publicKey);
            self::fail('Expected an exception.');
        } catch (\InvalidArgumentException $exception) {
            self::assertStringNotContainsString($publicKey, $exception->getMessage());
        }
    }
}
