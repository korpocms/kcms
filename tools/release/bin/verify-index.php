<?php

declare(strict_types=1);

/*
 * Verifies the signature envelope of a repository index (ADR 016).
 *
 * Usage: php verify-index.php --root-key <root public key file> <index.json> [<signature file>]
 * The signature file defaults to <index.json>.sig. Checks the certificate
 * with the root key, then the index bytes with the certified signing key.
 */

require_once __DIR__.'/../src/IndexSignature.php';

require_once __DIR__.'/../src/KeyCertificate.php';

require_once __DIR__.'/../src/SignatureEnvelope.php';

use Kcms\Tools\Release\SignatureEnvelope;

$options = getopt('', ['root-key:'], $restIndex);
$rootKeyPath = $options['root-key'] ?? null;
$positional = array_slice($argv ?? [], $restIndex);

if (!is_string($rootKeyPath) || '' === $rootKeyPath || 0 === count($positional) || count($positional) > 2) {
    fwrite(STDERR, "usage: php verify-index.php --root-key <root public key file> <index.json> [<signature file>]\n");

    exit(2);
}

$indexPath = $positional[0];
$signaturePath = $positional[1] ?? $indexPath.'.sig';

$files = [
    'root public key' => $rootKeyPath,
    'index' => $indexPath,
    'signature' => $signaturePath,
];
$contents = [];

foreach ($files as $label => $path) {
    $content = @file_get_contents($path);

    if (false === $content) {
        fwrite(STDERR, "error: cannot read {$label}: {$path}\n");

        exit(1);
    }

    $contents[$label] = $content;
}

try {
    $envelope = SignatureEnvelope::fromJson($contents['signature']);
    $valid = $envelope->verify($contents['index'], $contents['root public key']);
} catch (InvalidArgumentException $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
}

if (!$valid) {
    fwrite(STDERR, "error: signature invalid\n");

    exit(1);
}

echo "OK (key version {$envelope->certificate->keyVersion})\n";
