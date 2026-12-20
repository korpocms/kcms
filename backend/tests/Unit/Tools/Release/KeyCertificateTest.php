<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\Release;

use Kcms\Tools\Release\IndexSignature;
use Kcms\Tools\Release\KeyCertificate;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class KeyCertificateTest extends TestCase
{
    public function testRootSignsTheDocumentedMessage(): void
    {
        $root = IndexSignature::generateKeyPair();
        $signing = IndexSignature::generateKeyPair();

        $certificate = KeyCertificate::issue(3, $signing['public']."\n", $root['secret']);

        self::assertSame($signing['public'], $certificate->publicKey);
        self::assertTrue(IndexSignature::verify("kcms-signing-key\n3\n".$signing['public'], $certificate->signature, $root['public']));
        self::assertTrue($certificate->verify($root['public']));
    }

    public function testAnotherRootDoesNotVerify(): void
    {
        $certificate = KeyCertificate::issue(1, IndexSignature::generateKeyPair()['public'], IndexSignature::generateKeyPair()['secret']);

        self::assertFalse($certificate->verify(IndexSignature::generateKeyPair()['public']));
    }

    public function testAChangedKeyVersionDoesNotVerify(): void
    {
        $root = IndexSignature::generateKeyPair();
        $certificate = KeyCertificate::issue(1, IndexSignature::generateKeyPair()['public'], $root['secret']);

        $raised = new KeyCertificate(2, $certificate->publicKey, $certificate->signature);

        self::assertFalse($raised->verify($root['public']));
    }

    public function testJsonRoundTrip(): void
    {
        $certificate = KeyCertificate::issue(7, IndexSignature::generateKeyPair()['public'], IndexSignature::generateKeyPair()['secret']);

        self::assertEquals($certificate, KeyCertificate::fromJson($certificate->toJson()));
    }

    /**
     * @param array<mixed> $override
     */
    #[DataProvider('invalidCertificates')]
    public function testFromArrayRejectsInvalidFields(array $override, string $message): void
    {
        $valid = KeyCertificate::issue(1, IndexSignature::generateKeyPair()['public'], IndexSignature::generateKeyPair()['secret'])->toArray();

        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage($message);

        KeyCertificate::fromArray($override + $valid);
    }

    /**
     * @return iterable<string, array{array<mixed>, string}>
     */
    public static function invalidCertificates(): iterable
    {
        yield 'zero key version' => [['keyVersion' => 0], 'greater than zero'];

        yield 'string key version' => [['keyVersion' => '1'], 'must be an integer'];

        yield 'unknown field' => [['expires' => 'never'], 'unknown fields: expires'];

        yield 'short public key' => [['publicKey' => base64_encode('short')], 'must be 32 bytes'];

        yield 'non-canonical public key' => [['publicKey' => base64_encode(str_repeat('a', 32))."\n"], 'canonical Base64'];
    }

    public function testIssueRejectsAKeyVersionBelowOne(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        KeyCertificate::issue(0, IndexSignature::generateKeyPair()['public'], IndexSignature::generateKeyPair()['secret']);
    }
}
