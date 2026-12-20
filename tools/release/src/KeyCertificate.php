<?php

declare(strict_types=1);

namespace Kcms\Tools\Release;

/**
 * A signing key certified by a repository's root key (ADR 016).
 *
 * The root key signs exactly the bytes of message(): the line
 * "kcms-signing-key", the key version in decimal, and the signing key's
 * public key in canonical Base64, joined by "\n" without a trailing newline.
 */
final readonly class KeyCertificate
{
    public const string PURPOSE = 'kcms-signing-key';

    private const array FIELDS = ['keyVersion', 'publicKey', 'signature'];

    public function __construct(
        public int $keyVersion,
        public string $publicKey,
        public string $signature,
    ) {
        if ($keyVersion <= 0) {
            throw new \InvalidArgumentException(sprintf('Key version %d must be greater than zero.', $keyVersion));
        }
        IndexSignature::requireCanonical($publicKey, SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES, 'certified public key');
        IndexSignature::requireCanonical($signature, SODIUM_CRYPTO_SIGN_BYTES, 'certificate signature');
    }

    /**
     * Certifies a signing public key with the root secret key.
     */
    public static function issue(int $keyVersion, string $signingPublicKeyBase64, string $rootSecretKeyBase64): self
    {
        $publicKey = IndexSignature::canonical($signingPublicKeyBase64, SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES, 'signing public key');
        if ($keyVersion <= 0) {
            throw new \InvalidArgumentException(sprintf('Key version %d must be greater than zero.', $keyVersion));
        }

        return new self($keyVersion, $publicKey, IndexSignature::sign(self::message($keyVersion, $publicKey), $rootSecretKeyBase64));
    }

    /**
     * The exact bytes the root key signs.
     */
    public static function message(int $keyVersion, string $publicKeyBase64): string
    {
        return self::PURPOSE."\n".$keyVersion."\n".$publicKeyBase64;
    }

    public function verify(string $rootPublicKeyBase64): bool
    {
        return IndexSignature::verify(self::message($this->keyVersion, $this->publicKey), $this->signature, $rootPublicKeyBase64);
    }

    /**
     * @param array<mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $missing = array_diff(self::FIELDS, array_keys($data));
        if ([] !== $missing) {
            throw new \InvalidArgumentException(sprintf('Certificate is missing: %s.', implode(', ', $missing)));
        }
        $unknown = array_diff(array_keys($data), self::FIELDS);
        if ([] !== $unknown) {
            throw new \InvalidArgumentException(sprintf('Certificate has unknown fields: %s.', implode(', ', $unknown)));
        }

        $keyVersion = $data['keyVersion'];
        $publicKey = $data['publicKey'];
        $signature = $data['signature'];
        if (!is_int($keyVersion)) {
            throw new \InvalidArgumentException('Field "keyVersion" must be an integer.');
        }
        if (!is_string($publicKey) || !is_string($signature)) {
            throw new \InvalidArgumentException('Fields "publicKey" and "signature" must be strings.');
        }

        return new self($keyVersion, $publicKey, $signature);
    }

    public static function fromJson(string $json): self
    {
        try {
            $data = json_decode($json, true, 4, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            throw new \InvalidArgumentException(sprintf('Certificate is not valid JSON: %s', $e->getMessage()), 0, $e);
        }
        if (!is_array($data)) {
            throw new \InvalidArgumentException('Certificate must be a JSON object.');
        }

        return self::fromArray($data);
    }

    /**
     * @return array{keyVersion: int, publicKey: string, signature: string}
     */
    public function toArray(): array
    {
        return [
            'keyVersion' => $this->keyVersion,
            'publicKey' => $this->publicKey,
            'signature' => $this->signature,
        ];
    }

    public function toJson(): string
    {
        return json_encode($this->toArray(), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n";
    }
}
