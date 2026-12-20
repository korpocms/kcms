<?php

declare(strict_types=1);

/*
 * Certifies a signing key with the repository's root key (ADR 016).
 *
 * Usage: php certify-key.php --root-key <root secret key file> --public-key <signing public key file> --key-version <int>
 * Prints the certificate JSON. The root key signs exactly
 * "kcms-signing-key\n<key version>\n<Base64 public key>" (see KeyCertificate).
 * Every new signing key needs a key version higher than all earlier ones.
 */

require_once __DIR__.'/../src/IndexSignature.php';

require_once __DIR__.'/../src/KeyCertificate.php';

use Kcms\Tools\Release\KeyCertificate;

$options = getopt('', ['root-key:', 'public-key:', 'key-version:'], $restIndex);
$rootKeyPath = $options['root-key'] ?? null;
$publicKeyPath = $options['public-key'] ?? null;
$keyVersion = $options['key-version'] ?? null;

if (!is_string($rootKeyPath) || !is_string($publicKeyPath) || !is_string($keyVersion) || $restIndex !== count($argv ?? [])) {
    fwrite(STDERR, "usage: php certify-key.php --root-key <root secret key file> --public-key <signing public key file> --key-version <int>\n");

    exit(2);
}

if (1 !== preg_match('/^[1-9][0-9]{0,17}$/D', $keyVersion)) {
    fwrite(STDERR, "error: --key-version must be a positive integer, got \"{$keyVersion}\"\n");

    exit(1);
}

$publicKey = @file_get_contents($publicKeyPath);

if (false === $publicKey) {
    fwrite(STDERR, "error: cannot read signing public key: {$publicKeyPath}\n");

    exit(1);
}

$rootKey = @file_get_contents($rootKeyPath);

if (false === $rootKey) {
    fwrite(STDERR, "error: cannot read root secret key: {$rootKeyPath}\n");

    exit(1);
}

try {
    echo KeyCertificate::issue((int) $keyVersion, $publicKey, $rootKey)->toJson();
} catch (InvalidArgumentException $exception) {
    fwrite(STDERR, "error: {$exception->getMessage()}\n");

    exit(1);
} finally {
    sodium_memzero($rootKey);
}
