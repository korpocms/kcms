<?php

declare(strict_types=1);

namespace Kcms\Tools\Release;

/**
 * The signature file next to a repository index, index.json.sig (ADR 016,
 * provisional format 1): the certificate of the signing key and the
 * signing key's detached signature over the raw index bytes.
 */
final readonly class SignatureEnvelope
{
    public const int FORMAT = 1;

    private const array FIELDS = ['format', 'certificate', 'signature'];

    public function __construct(
        public KeyCertificate $certificate,
        public string $signature,
    ) {
        IndexSignature::requireCanonical($signature, SODIUM_CRYPTO_SIGN_BYTES, 'index signature');
    }

    /**
     * Signs the index bytes with the signing key the certificate names.
     */
    public static function sign(string $indexBytes, KeyCertificate $certificate, string $signingSecretKeyBase64): self
    {
        if (IndexSignature::publicKeyOf($signingSecretKeyBase64) !== $certificate->publicKey) {
            throw new \InvalidArgumentException('The signing key does not match the public key in the certificate.');
        }

        return new self($certificate, IndexSignature::sign($indexBytes, $signingSecretKeyBase64));
    }

    /**
     * Checks the certificate with the trusted root key, then the index
     * bytes with the certified signing key.
     */
    public function verify(string $indexBytes, string $rootPublicKeyBase64): bool
    {
        return $this->certificate->verify($rootPublicKeyBase64)
            && IndexSignature::verify($indexBytes, $this->signature, $this->certificate->publicKey);
    }

    public static function fromJson(string $json): self
    {
        try {
            $data = json_decode($json, true, 4, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            throw new \InvalidArgumentException(sprintf('Signature envelope is not valid JSON: %s', $e->getMessage()), 0, $e);
        }
        if (!is_array($data)) {
            throw new \InvalidArgumentException('Signature envelope must be a JSON object.');
        }

        $missing = array_diff(self::FIELDS, array_keys($data));
        if ([] !== $missing) {
            throw new \InvalidArgumentException(sprintf('Signature envelope is missing: %s.', implode(', ', $missing)));
        }
        $unknown = array_diff(array_keys($data), self::FIELDS);
        if ([] !== $unknown) {
            throw new \InvalidArgumentException(sprintf('Signature envelope has unknown fields: %s.', implode(', ', $unknown)));
        }
        if (self::FORMAT !== $data['format']) {
            throw new \InvalidArgumentException(sprintf('Signature envelope format must be %d.', self::FORMAT));
        }
        if (!is_array($data['certificate'])) {
            throw new \InvalidArgumentException('Field "certificate" must be an object.');
        }
        if (!is_string($data['signature'])) {
            throw new \InvalidArgumentException('Field "signature" must be a string.');
        }

        return new self(KeyCertificate::fromArray($data['certificate']), $data['signature']);
    }

    public function toJson(): string
    {
        return json_encode([
            'format' => self::FORMAT,
            'certificate' => $this->certificate->toArray(),
            'signature' => $this->signature,
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n";
    }
}
