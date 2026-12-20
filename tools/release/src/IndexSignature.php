<?php

declare(strict_types=1);

namespace Kcms\Tools\Release;

/**
 * Ed25519 detached signatures over the raw bytes of a repository index (ADR 016).
 *
 * Keys and signatures are exchanged as Base64 strings. Error messages never
 * contain key material.
 */
final class IndexSignature
{
    /**
     * @return array{secret: string, public: string} Base64-encoded key pair
     */
    public static function generateKeyPair(): array
    {
        $keyPair = sodium_crypto_sign_keypair();
        $secretKey = sodium_crypto_sign_secretkey($keyPair);
        $publicKey = sodium_crypto_sign_publickey($keyPair);

        $result = [
            'secret' => base64_encode($secretKey),
            'public' => base64_encode($publicKey),
        ];

        sodium_memzero($keyPair);
        sodium_memzero($secretKey);

        return $result;
    }

    /**
     * Returns a Base64-encoded detached signature over exactly $indexBytes.
     */
    public static function sign(string $indexBytes, string $secretKeyBase64): string
    {
        $secretKey = self::decode($secretKeyBase64, SODIUM_CRYPTO_SIGN_SECRETKEYBYTES, 'secret key');

        try {
            $signature = sodium_crypto_sign_detached($indexBytes, $secretKey);
        } finally {
            sodium_memzero($secretKey);
        }

        return base64_encode($signature);
    }

    /**
     * Returns false for a signature that does not match; throws for malformed input.
     */
    public static function verify(string $indexBytes, string $signatureBase64, string $publicKeyBase64): bool
    {
        $signature = self::decode($signatureBase64, SODIUM_CRYPTO_SIGN_BYTES, 'signature');
        $publicKey = self::decode($publicKeyBase64, SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES, 'public key');

        return sodium_crypto_sign_verify_detached($signature, $indexBytes, $publicKey);
    }

    /**
     * Returns the Base64-encoded public key that belongs to a secret key.
     */
    public static function publicKeyOf(string $secretKeyBase64): string
    {
        $secretKey = self::decode($secretKeyBase64, SODIUM_CRYPTO_SIGN_SECRETKEYBYTES, 'secret key');

        try {
            return base64_encode(sodium_crypto_sign_publickey_from_secretkey($secretKey));
        } finally {
            sodium_memzero($secretKey);
        }
    }

    /**
     * Returns the canonical Base64 form of a value read from a file, which
     * may carry surrounding whitespace.
     */
    public static function canonical(string $base64, int $expectedLength, string $label): string
    {
        return base64_encode(self::decode($base64, $expectedLength, $label));
    }

    /**
     * Accepts only canonical Base64 of the expected length, as signed
     * envelopes and certificates carry it.
     */
    public static function requireCanonical(string $base64, int $expectedLength, string $label): void
    {
        if (base64_encode(self::decode($base64, $expectedLength, $label)) !== $base64) {
            throw new \InvalidArgumentException(sprintf('The %s must be canonical Base64.', $label));
        }
    }

    /**
     * @return non-empty-string
     */
    private static function decode(string $base64, int $expectedLength, string $label): string
    {
        $decoded = base64_decode(trim($base64), true);

        if (false === $decoded) {
            throw new \InvalidArgumentException(\sprintf('The %s is not valid Base64.', $label));
        }

        if ('' === $decoded || \strlen($decoded) !== $expectedLength) {
            $length = \strlen($decoded);
            sodium_memzero($decoded);

            throw new \InvalidArgumentException(\sprintf('The %s must be %d bytes, got %d.', $label, $expectedLength, $length));
        }

        return $decoded;
    }
}
