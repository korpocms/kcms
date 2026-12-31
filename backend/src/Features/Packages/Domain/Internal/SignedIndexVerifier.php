<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Packages\Domain\Model\SourceTrust;
use Kcms\Features\Packages\Domain\Model\VerifiedIndex;

/**
 * Verifies a repository index and its signature envelope (ADR 016,
 * envelope format 1):
 *
 *     {"format": 1,
 *      "certificate": {"keyVersion": 3, "publicKey": "<Base64>", "signature": "<Base64>"},
 *      "signature": "<Base64>"}
 *
 * The root key signs "kcms-signing-key\n<keyVersion>\n<publicKey as in the
 * envelope>"; the certified key signs the raw index bytes. The index bytes
 * are parsed only after both signatures and the key version passed, so
 * unverified input never reaches the index parser. The envelope is the
 * security boundary, so unlike the index it may not have unknown fields.
 */
final class SignedIndexVerifier
{
    public const int ENVELOPE_FORMAT = 1;

    public const string CERTIFICATE_PURPOSE = 'kcms-signing-key';

    /** An envelope is a few hundred bytes; anything far larger is not one. */
    public const int MAX_ENVELOPE_BYTES = 4096;

    public function __construct(
        private readonly IndexDocumentParser $parser = new IndexDocumentParser(),
    ) {}

    #[\NoDiscard]
    public function verify(
        string $indexBytes,
        string $envelopeBytes,
        SourceTrust $trust,
        string $expectedRepository,
        \DateTimeImmutable $now,
    ): VerifiedIndex|VerifyIndexFailure {
        $rootKey = self::decode($trust->rootPublicKey, SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES);
        if (null === $rootKey) {
            return IndexRejected::InvalidTrustedRootKey;
        }

        $envelope = $this->parseEnvelope($envelopeBytes);
        if ($envelope instanceof VerifyIndexFailure) {
            return $envelope;
        }

        $certificateMessage = self::CERTIFICATE_PURPOSE."\n".$envelope['keyVersion']."\n".$envelope['publicKeyBase64'];
        if (!self::signatureIsValid($envelope['certificateSignature'], $certificateMessage, $rootKey)) {
            return IndexRejected::InvalidCertificate;
        }

        if ($envelope['keyVersion'] < $trust->highestKeyVersion) {
            return new IndexKeyVersionRollback($envelope['keyVersion'], $trust->highestKeyVersion);
        }

        if (!self::signatureIsValid($envelope['indexSignature'], $indexBytes, $envelope['publicKey'])) {
            return IndexRejected::InvalidSignature;
        }

        $document = $this->parser->parse($indexBytes);
        if ($document instanceof ParseIndexFailure) {
            return self::rejectedDocument($document);
        }

        if ($document['repository'] !== $expectedRepository) {
            return new IndexRepositoryMismatch($document['repository'], $expectedRepository);
        }

        // An equal sequence is the same publication read again.
        if ($document['sequence'] < $trust->highestSequence) {
            return new IndexSequenceRollback($document['sequence'], $trust->highestSequence);
        }

        if (null !== $document['expires'] && $now > $document['expires']) {
            return new IndexExpired($document['expires']);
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
     * @param non-empty-string $signature
     * @param non-empty-string $publicKey
     */
    private static function signatureIsValid(string $signature, string $message, string $publicKey): bool
    {
        try {
            return sodium_crypto_sign_verify_detached($signature, $message, $publicKey);
        } catch (\SodiumException $e) {
            throw new Unrecoverable('decode() returns signatures and keys of their exact sodium lengths', $e);
        }
    }

    #[\NoDiscard]
    private static function rejectedDocument(ParseIndexFailure $failure): VerifyIndexFailure
    {
        return match (true) {
            $failure instanceof IndexMalformed => match ($failure) {
                IndexMalformed::NotJson => IndexRejected::IndexNotJson,
                IndexMalformed::NotObject => IndexRejected::IndexNotObject,
                IndexMalformed::UnsupportedFormat => IndexRejected::UnsupportedIndexFormat,
                IndexMalformed::InvalidRepository => IndexRejected::InvalidRepository,
                IndexMalformed::InvalidSequence => IndexRejected::InvalidSequence,
                IndexMalformed::PackagesNotList => IndexRejected::PackagesNotList,
                IndexMalformed::InvalidExpiry => IndexRejected::InvalidExpiry,
            },
            $failure instanceof IndexFieldsMalformed => new IndexFieldsRejected($failure->package, $failure->missing),
            $failure instanceof IndexPackageMalformed => new IndexPackageRejected($failure->defect, $failure->position, $failure->id, $failure->version),
        };
    }

    /**
     * @return array{keyVersion: int, publicKeyBase64: string, publicKey: non-empty-string, certificateSignature: non-empty-string, indexSignature: non-empty-string}|VerifyIndexFailure
     */
    #[\NoDiscard]
    private function parseEnvelope(string $bytes): array|VerifyIndexFailure
    {
        if (strlen($bytes) > self::MAX_ENVELOPE_BYTES) {
            return IndexRejected::EnvelopeTooLarge;
        }

        try {
            $envelope = json_decode($bytes, false, 3, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return IndexRejected::EnvelopeNotJson;
        }

        if (!$envelope instanceof \stdClass) {
            return IndexRejected::EnvelopeNotObject;
        }
        $fields = get_object_vars($envelope);
        if (self::ENVELOPE_FORMAT !== ($fields['format'] ?? null)) {
            return IndexRejected::UnsupportedEnvelopeFormat;
        }
        if (!self::hasExactFields($fields, ['format', 'certificate', 'signature'])) {
            return IndexRejected::InvalidEnvelopeFields;
        }

        $certificate = $fields['certificate'];
        if (!$certificate instanceof \stdClass) {
            return IndexRejected::CertificateNotObject;
        }
        $certificateFields = get_object_vars($certificate);
        if (!self::hasExactFields($certificateFields, ['keyVersion', 'publicKey', 'signature'])) {
            return IndexRejected::InvalidCertificateFields;
        }

        $keyVersion = $certificateFields['keyVersion'];
        if (!is_int($keyVersion) || $keyVersion <= 0) {
            return IndexRejected::InvalidKeyVersion;
        }
        $publicKeyBase64 = $certificateFields['publicKey'];
        $publicKey = self::decode($publicKeyBase64, SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES);
        if (null === $publicKey || !is_string($publicKeyBase64)) {
            return IndexRejected::InvalidCertifiedKey;
        }
        $certificateSignature = self::decode($certificateFields['signature'], SODIUM_CRYPTO_SIGN_BYTES);
        if (null === $certificateSignature) {
            return IndexRejected::InvalidCertificateSignatureEncoding;
        }
        $indexSignature = self::decode($fields['signature'], SODIUM_CRYPTO_SIGN_BYTES);
        if (null === $indexSignature) {
            return IndexRejected::InvalidIndexSignatureEncoding;
        }

        return [
            'keyVersion' => $keyVersion,
            'publicKeyBase64' => $publicKeyBase64,
            'publicKey' => $publicKey,
            'certificateSignature' => $certificateSignature,
            'indexSignature' => $indexSignature,
        ];
    }

    /**
     * @param array<array-key, mixed> $fields
     * @param list<string>            $expected
     */
    private static function hasExactFields(array $fields, array $expected): bool
    {
        $names = array_map(strval(...), array_keys($fields));

        return [] === array_diff($expected, $names) && [] === array_diff($names, $expected);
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
}
