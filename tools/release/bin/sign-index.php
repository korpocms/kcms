<?php

declare(strict_types=1);

/*
 * Signs a repository index with a certified signing key (ADR 016).
 *
 * Usage: php sign-index.php --key <signing secret key file> --certificate <certificate.json> <index.json>
 * Writes <index.json>.sig, the signature envelope (provisional format 1):
 * {"format": 1, "certificate": {...}, "signature": "<Base64>"}, where the
 * signature is a detached Ed25519 signature over the raw index bytes.
 * Refuses a signing key that does not match the certificate.
 */

require_once __DIR__.'/../src/IndexSignature.php';

require_once __DIR__.'/../src/KeyCertificate.php';

require_once __DIR__.'/../src/SignatureEnvelope.php';

use Kcms\Tools\Release\KeyCertificate;
use Kcms\Tools\Release\SignatureEnvelope;

$options = getopt('', ['key:', 'certificate:'], $restIndex);
$keyPath = $options['key'] ?? null;
$certificatePath = $options['certificate'] ?? null;
$positional = array_slice($argv ?? [], $restIndex);

if (!is_string($keyPath) || '' === $keyPath || !is_string($certificatePath) || '' === $certificatePath || 1 !== count($positional)) {
    fwrite(STDERR, "usage: php sign-index.php --key <signing secret key file> --certificate <certificate.json> <index.json>\n");

    exit(2);
}

$indexPath = $positional[0];
$certificateJson = @file_get_contents($certificatePath);

if (false === $certificateJson) {
    fwrite(STDERR, "error: cannot read certificate: {$certificatePath}\n");

    exit(1);
}

$indexBytes = @file_get_contents($indexPath);

if (false === $indexBytes) {
    fwrite(STDERR, "error: cannot read index: {$indexPath}\n");

    exit(1);
}

$secretKey = @file_get_contents($keyPath);

if (false === $secretKey) {
    fwrite(STDERR, "error: cannot read secret key: {$keyPath}\n");

    exit(1);
}

try {
    $envelope = SignatureEnvelope::sign($indexBytes, KeyCertificate::fromJson($certificateJson), $secretKey);
} catch (InvalidArgumentException $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
} finally {
    sodium_memzero($secretKey);
}

$signaturePath = $indexPath.'.sig';

if (false === file_put_contents($signaturePath, $envelope->toJson(), LOCK_EX)) {
    fwrite(STDERR, "error: cannot write signature: {$signaturePath}\n");

    exit(1);
}

echo "Wrote {$signaturePath}\n";
