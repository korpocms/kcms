<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\Runtime;

/**
 * The result of a PHP script run in a separate process, for rules that
 * check runtime behavior or command line tools.
 */
final readonly class PhpProcess
{
    private function __construct(
        public int $exitCode,
        public string $output,
        public string $errors,
    ) {}

    /**
     * Runs the script with the current PHP binary, without a shell.
     *
     * @param list<string> $arguments
     */
    public static function run(string $script, array $arguments = [], ?string $workingDirectory = null): self
    {
        $process = proc_open(
            [PHP_BINARY, $script, ...$arguments],
            [1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
            $pipes,
            $workingDirectory,
        );
        if (!is_resource($process)) {
            throw new \RuntimeException(sprintf('Cannot start a PHP process for "%s".', $script));
        }
        $output = (string) stream_get_contents($pipes[1]);
        $errors = (string) stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);

        return new self(proc_close($process), $output, $errors);
    }
}
