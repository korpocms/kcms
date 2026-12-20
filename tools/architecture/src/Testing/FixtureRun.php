<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\Testing;

/**
 * Runs PHPStan with the architecture checks over the fixture source tree
 * (backend/tests/Architecture/Fixtures) and returns what it reports. The
 * analysis runs once per process; later calls reuse its result.
 */
final class FixtureRun
{
    public const string CONFIG = 'tests/Architecture/Fixtures/phpstan.neon';
    public const string SOURCE_ROOT = 'tests/Architecture/Fixtures/src';

    /**
     * @var null|list<FixtureViolation>
     */
    private static ?array $violations = null;

    private function __construct() {}

    /**
     * @return list<FixtureViolation>
     */
    public static function violations(): array
    {
        return self::$violations ??= self::run();
    }

    /**
     * @return list<FixtureViolation>
     */
    private static function run(): array
    {
        $backend = dirname(__DIR__, 4).'/backend';
        $command = [
            PHP_BINARY,
            $backend.'/vendor/bin/phpstan',
            'analyse',
            '--configuration='.$backend.'/'.self::CONFIG,
            '--error-format=json',
            '--no-progress',
            '--memory-limit=1G',
        ];
        $process = proc_open($command, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, $backend);
        if (!is_resource($process)) {
            throw new \RuntimeException('PHPStan could not be started for the architecture fixtures.');
        }
        $output = (string) stream_get_contents($pipes[1]);
        $errorOutput = (string) stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);
        proc_close($process);

        try {
            $report = json_decode($output, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException $exception) {
            throw new \RuntimeException(sprintf("PHPStan did not report JSON for the architecture fixtures:\n%s\n%s", $output, $errorOutput), 0, $exception);
        }
        if (!is_array($report) || !is_array($report['files'] ?? null) || !is_array($report['errors'] ?? null)) {
            throw new \RuntimeException('PHPStan reported an unknown JSON shape for the architecture fixtures.');
        }
        if ([] !== $report['errors']) {
            throw new \RuntimeException("PHPStan failed on the architecture fixtures:\n".implode("\n", array_map(strval(...), array_filter($report['errors'], is_string(...)))));
        }

        $sourceRoot = $backend.'/'.self::SOURCE_ROOT.'/';
        $violations = [];
        foreach ($report['files'] as $file => $result) {
            $file = (string) $file;
            if (!str_starts_with($file, $sourceRoot) || !is_array($result) || !is_array($result['messages'] ?? null)) {
                throw new \RuntimeException(sprintf('PHPStan reported an unexpected file for the architecture fixtures: %s', $file));
            }
            foreach ($result['messages'] as $message) {
                if (!is_array($message) || !is_string($message['message'] ?? null) || !is_int($message['line'] ?? null)) {
                    throw new \RuntimeException(sprintf('PHPStan reported a malformed message for %s.', $file));
                }
                $identifier = $message['identifier'] ?? '';
                $tip = $message['tip'] ?? '';
                $violations[] = new FixtureViolation(
                    is_string($identifier) ? $identifier : '',
                    substr($file, strlen($sourceRoot)),
                    $message['line'],
                    $message['message'],
                    is_string($tip) ? $tip : '',
                );
            }
        }

        return $violations;
    }
}
