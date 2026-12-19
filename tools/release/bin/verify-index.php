<?php

declare(strict_types=1);

/*
 * Verifies the detached Ed25519 signature of a repository index (ADR 016).
 *
 * Usage: php verify-index.php --public-key <file> <index.json> [<signature file>]
 * The signature file defaults to <index.json>.sig.
 */

require_once __DIR__.'/../src/IndexSignature.php';

use Kcms\Tools\Release\IndexSignature;

$options = getopt('', ['public-key:'], $restIndex);
$publicKeyPath = $options['public-key'] ?? null;
$positional = array_slice($argv ?? [], $restIndex);

if (!is_string($publicKeyPath) || '' === $publicKeyPath || 0 === count($positional) || count($positional) > 2) {
    fwrite(STDERR, "usage: php verify-index.php --public-key <file> <index.json> [<signature file>]\n");

    exit(2);
}

$indexPath = $positional[0];
$signaturePath = $positional[1] ?? $indexPath.'.sig';

$files = [
    'public key' => $publicKeyPath,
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
    $valid = IndexSignature::verify($contents['index'], $contents['signature'], $contents['public key']);
} catch (InvalidArgumentException $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
}

if (!$valid) {
    fwrite(STDERR, "error: signature invalid\n");

    exit(1);
}

echo "OK\n";
