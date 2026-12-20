<?php

declare(strict_types=1);

/*
 * Runs a front controller and reports the stream wrappers registered after
 * it, for the ARCH-12 runtime check. Run it in a separate PHP process: the
 * front controller may send output, headers, or exit.
 *
 * Usage: php probe-stream-wrappers.php <front controller>
 * Prints a marker line followed by the wrappers as a JSON list.
 */

const KCMS_PROBE_MARKER = 'KCMS-STREAM-WRAPPERS:';

$frontController = $argv[1] ?? null;
if (!is_string($frontController) || !is_file($frontController)) {
    fwrite(STDERR, "usage: php probe-stream-wrappers.php <front controller>\n");

    exit(2);
}

// Shutdown functions also run when the front controller exits; the
// controller's own output is discarded so only the report is printed.
register_shutdown_function(static function (): void {
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    echo "\n".KCMS_PROBE_MARKER.json_encode(stream_get_wrappers(), JSON_THROW_ON_ERROR)."\n";
});

ob_start();

(static function (string $kcmsFrontController): void {
    require $kcmsFrontController;
})($frontController);
