<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Model\IndexRejected;
use Kcms\Features\Packages\Domain\Model\IndexRejection;
use Kcms\Features\Packages\Domain\Model\SourceTrust;
use Kcms\Features\Packages\Domain\Model\VerifiedIndex;

/**
 * Verifies a repository index and its signature envelope (ADR 016,
 * provisional envelope format 1):
 *
 *     {"format": 1,
 *      "certificate": {"keyVersion": 3, "publicKey": "<Base64>", "signature": "<Base64>"},
 *      "signature": "<Base64>"}
 *
 * The root key signs "kcms-signing-key\n<keyVersion>\n<publicKey as in the
 * envelope>"; the certified key signs the raw index bytes. The index bytes
 * are parsed only after both signatures and the key version passed, so
 * unverified input never reaches the index parser.
 */
final class SignedIndexVerifier
{
    public const int ENVELOPE_FORMAT = 1;

    public const string CERTIFICATE_PURPOSE = 'kcms-signing-key';

    /** An envelope is a few hundred bytes; anything far larger is not one. */
    private const int MAX_ENVELOPE_BYTES = 4096;

    public function __construct(
        private readonly IndexDocumentParser $parser = new IndexDocumentParser(),
    ) {}

    /**
     * @throws IndexRejected
     */
    public function verify(
        string $indexBytes,
        string $envelopeBytes,
        SourceTrust $trust,
        string $expectedRepository,
        \DateTimeImmutable $now,
    ): VerifiedIndex {
        $rootKey = self::decode($trust->rootPublicKey, SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES)
            ?? throw new IndexRejected(IndexRejection::InvalidTrustedRootKey, 'The trusted root key is not a Base64 Ed25519 public key.');

        $envelope = $this->parseEnvelope($envelopeBytes);

        $certificateMessage = self::CERTIFICATE_PURPOSE."\n".$envelope['keyVersion']."\n".$envelope['publicKeyBase64'];
        if (!sodium_crypto_sign_verify_detached($envelope['certificateSignature'], $certificateMessage, $rootKey)) {
            throw new IndexRejected(IndexRejection::InvalidCertificate, 'The signing key certificate is not signed by the trusted root key.');
        }

        if ($envelope['keyVersion'] < $trust->highestKeyVersion) {
            throw new IndexRejected(IndexRejection::KeyVersionRollback, sprintf('Key version %d is lower than the accepted key version %d.', $envelope['keyVersion'], $trust->highestKeyVersion));
        }

        if (!sodium_crypto_sign_verify_detached($envelope['indexSignature'], $indexBytes, $envelope['publicKey'])) {
            throw new IndexRejected(IndexRejection::InvalidSignature, 'The index is not signed by the certified signing key.');
        }

        $document = $this->parser->parse($indexBytes);

        if ($document['repository'] !== $expectedRepository) {
            throw new IndexRejected(IndexRejection::RepositoryMismatch, sprintf('The index belongs to repository "%s", not "%s".', $document['repository'], $expectedRepository));
        }

        // An equal sequence is the same publication read again.
        if ($document['sequence'] < $trust->highestSequence) {
            throw new IndexRejected(IndexRejection::SequenceRollback, sprintf('Sequence %d is lower than the accepted sequence %d.', $document['sequence'], $trust->highestSequence));
        }

        if (null !== $document['expires'] && $now > $document['expires']) {
            throw new IndexRejected(IndexRejection::Expired, sprintf('The index expired at %s.', $document['expires']->format('Y-m-d\TH:i:s\Z')));
        }

        return new VerifiedIndex(
            $document['repository'],
            $document['sequence'],
            $envelope['keyVersion'],
            $document['expires'],
            $document['packages'],
            new SourceTrust($trust->rootPublicKey, $document['sequence'], $envelope['keyVersion']),
        );
    }

    /**
     * @return array{keyVersion: int, publicKeyBase64: string, publicKey: non-empty-string, certificateSignature: non-empty-string, indexSignature: non-empty-string}
     *
     * @throws IndexRejected
     */
    private function parseEnvelope(string $bytes): array
    {
        if (strlen($bytes) > self::MAX_ENVELOPE_BYTES) {
            throw self::malformed('The envelope is larger than %d bytes.', self::MAX_ENVELOPE_BYTES);
        }

        try {
            $envelope = json_decode($bytes, false, 3, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            throw self::malformed('The envelope is not valid JSON: %s', $e->getMessage());
        }

        if (!$envelope instanceof \stdClass) {
            throw self::malformed('The envelope must be a JSON object.');
        }
        $fields = get_object_vars($envelope);
        if (self::ENVELOPE_FORMAT !== ($fields['format'] ?? null)) {
            throw new IndexRejected(IndexRejection::UnsupportedEnvelopeFormat, sprintf('The envelope format must be %d.', self::ENVELOPE_FORMAT));
        }
        self::requireExactFields($fields, ['format', 'certificate', 'signature'], 'envelope');

        $certificate = $fields['certificate'];
        if (!$certificate instanceof \stdClass) {
            throw self::malformed('The certificate must be a JSON object.');
        }
        $certificateFields = get_object_vars($certificate);
        self::requireExactFields($certificateFields, ['keyVersion', 'publicKey', 'signature'], 'certificate');

        $keyVersion = $certificateFields['keyVersion'];
        if (!is_int($keyVersion) || $keyVersion <= 0) {
            throw self::malformed('The key version must be a positive integer.');
        }
        $publicKeyBase64 = $certificateFields['publicKey'];
        $publicKey = self::decode($publicKeyBase64, SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES);
        if (null === $publicKey || !is_string($publicKeyBase64)) {
            throw self::malformed('The certified public key must be canonical Base64 of %d bytes.', SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES);
        }

        return [
            'keyVersion' => $keyVersion,
            'publicKeyBase64' => $publicKeyBase64,
            'publicKey' => $publicKey,
            'certificateSignature' => self::decode($certificateFields['signature'], SODIUM_CRYPTO_SIGN_BYTES)
                ?? throw self::malformed('The certificate signature must be canonical Base64 of %d bytes.', SODIUM_CRYPTO_SIGN_BYTES),
            'indexSignature' => self::decode($fields['signature'], SODIUM_CRYPTO_SIGN_BYTES)
                ?? throw self::malformed('The index signature must be canonical Base64 of %d bytes.', SODIUM_CRYPTO_SIGN_BYTES),
        ];
    }

    /**
     * @param array<array-key, mixed> $fields
     * @param list<string>            $expected
     *
     * @throws IndexRejected
     */
    private static function requireExactFields(array $fields, array $expected, string $label): void
    {
        $names = array_map(strval(...), array_keys($fields));
        $missing = array_diff($expected, $names);
        $unknown = array_diff($names, $expected);
        if ([] !== $missing || [] !== $unknown) {
            throw self::malformed('The %s must have exactly the fields %s.', $label, implode(', ', $expected));
        }
    }

    /**
     * Accepts only canonical Base64 that decodes to exactly $length bytes.
     *
     * @return null|non-empty-string
     */
    private static function decode(mixed $base64, int $length): ?string
    {
        if (!is_string($base64)) {
            return null;
        }
        $raw = base64_decode($base64, true);
        if (false === $raw || '' === $raw || strlen($raw) !== $length || base64_encode($raw) !== $base64) {
            return null;
        }

        return $raw;
    }

    private static function malformed(string $format, int|string ...$values): IndexRejected
    {
        return new IndexRejected(IndexRejection::MalformedEnvelope, sprintf($format, ...$values));
    }
}
