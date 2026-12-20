<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\Runtime;

/**
 * Runs a front controller in a separate PHP process and reports which
 * stream wrappers are still registered after it ran (ADR 024).
 */
final class StreamWrapperProbe
{
    public const array URL_WRAPPERS = ['http', 'https', 'ftp', 'ftps'];

    private const string RUNNER = __DIR__.'/../../bin/probe-stream-wrappers.php';

    private const string MARKER = 'KCMS-STREAM-WRAPPERS:';

    private function __construct() {}

    /**
     * The URL stream wrappers that are still registered after the front
     * controller ran.
     *
     * @return list<string>
     */
    public static function urlWrappersAfter(string $frontController): array
    {
        return array_values(array_intersect(self::URL_WRAPPERS, self::wrappersAfter($frontController)));
    }

    /**
     * @return list<string>
     */
    public static function wrappersAfter(string $frontController): array
    {
        $process = proc_open(
            [PHP_BINARY, self::RUNNER, $frontController],
            [1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
            $pipes,
            dirname($frontController),
        );
        if (!is_resource($process)) {
            throw new \RuntimeException(sprintf('Cannot start a PHP process for "%s".', $frontController));
        }
        $output = (string) stream_get_contents($pipes[1]);
        $errors = (string) stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);
        proc_close($process);

        $position = strrpos($output, self::MARKER);
        if (false === $position) {
            throw new \RuntimeException(sprintf('Front controller "%s" did not report its stream wrappers: %s', $frontController, trim($errors.$output)));
        }
        $wrappers = json_decode(trim(substr($output, $position + strlen(self::MARKER))), true, 2, JSON_THROW_ON_ERROR);
        if (!is_array($wrappers) || !array_is_list($wrappers)) {
            throw new \RuntimeException(sprintf('Front controller "%s" reported malformed stream wrappers.', $frontController));
        }

        return array_map(static fn (mixed $wrapper): string => is_string($wrapper) ? $wrapper : throw new \RuntimeException('Stream wrapper names must be strings.'), $wrappers);
    }
}
