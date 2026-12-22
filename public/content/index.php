<?php

declare(strict_types=1);
use Kcms\App\Composition\Kernel;

// The paths file names the active code release and the data directory
// (ADR 019). It is written by the installer, switched by updates, and in
// development by docker/php/dev-entrypoint.sh. It holds plain data, so it
// may be read before the bootstrap.
$kcmsPaths = is_file(dirname(__DIR__).'/kcms-paths.php') ? require dirname(__DIR__).'/kcms-paths.php' : null;
$kcmsCode = is_array($kcmsPaths) && is_string($kcmsPaths['code'] ?? null) ? $kcmsPaths['code'] : null;

// The release's bootstrap runs before any application code (ADR 024,
// ARCH-12). In the installed layout (ADR 025) the front controllers are
// copies in the document root, so it is found through the paths file;
// without one, the checkout's bootstrap still removes the URL wrappers.
$kcmsBootstrap = ($kcmsCode ?? dirname(__DIR__, 2)).'/backend/bootstrap.php';
if (is_file($kcmsBootstrap)) {
    require $kcmsBootstrap;
}
if (null === $kcmsCode || !is_file($kcmsBootstrap)) {
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Service unavailable: this installation has no paths file.\n";

    return;
}

require $kcmsCode.'/backend/vendor/autoload.php';

Kernel::fromPathsFile($kcmsPaths, dirname(__DIR__))->handleContent();
