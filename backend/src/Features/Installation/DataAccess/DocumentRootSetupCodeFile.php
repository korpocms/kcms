<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\DataAccess;

use Kcms\Features\Installation\Domain\Model\SetupCode;
use Kcms\Features\Installation\Domain\Ports\DeleteSetupCodeFailure;
use Kcms\Features\Installation\Domain\Ports\SetupCodeFile;
use Kcms\Features\Installation\Domain\Ports\WriteSetupCodeFailure;
use Psr\Log\LoggerInterface;
use Random\RandomException;

/**
 * The setup code in kcms-setup-code.php in the document root, next to the
 * front controllers and the paths file, where the administrator finds it
 * through FTP (ADR 025).
 *
 * Requested over HTTP, the file outputs nothing. Like a front controller,
 * it first requires backend/bootstrap.php, which removes the URL stream
 * wrappers (ARCH-12). The application never includes it: the code is
 * read from the return statement.
 */
final readonly class DocumentRootSetupCodeFile implements SetupCodeFile
{
    public const string NAME = 'kcms-setup-code.php';

    private const string RETURN_STATEMENT = "/^return '([A-Z0-9-]+)';$/m";

    public function __construct(
        private string $documentRoot,
        private string $bootstrapFile,
        private LoggerInterface $logger,
    ) {}

    public function read(): ?SetupCode
    {
        $path = $this->path();
        if (!is_file($path)) {
            return null;
        }
        $source = @file_get_contents($path);
        if (false === $source || 1 !== preg_match(self::RETURN_STATEMENT, $source, $match)) {
            return null;
        }
        $code = SetupCode::parse($match[1]);

        return $code instanceof SetupCode ? $code : null;
    }

    #[\NoDiscard]
    public function write(SetupCode $code): ?WriteSetupCodeFailure
    {
        $source = <<<PHP
            <?php

            declare(strict_types=1);

            // The setup code of this KCMS installation (ADR 025). Enter it in
            // the setup at /app/setup. Delete this file to get a new code; this
            // ends the claim made with the old one. Requested over HTTP, this
            // file outputs nothing. It is deleted when the setup is finished.

            require {$this->exported($this->bootstrapFile)};

            return '{$code->value}';

            PHP;

        $path = $this->path();

        try {
            $suffix = bin2hex(random_bytes(6));
        } catch (RandomException) {
            return $this->failed(WriteSetupCodeFailure::RandomnessUnavailable, $path);
        }
        $temporary = sprintf('%s/.%s.%s.tmp', $this->documentRoot, self::NAME, $suffix);
        if (false === @file_put_contents($temporary, $source, LOCK_EX)) {
            return $this->failed(WriteSetupCodeFailure::TemporaryFileNotWritten, $temporary);
        }
        @chmod($temporary, 0o640);
        if (!@rename($temporary, $path)) {
            @unlink($temporary);

            return $this->failed(WriteSetupCodeFailure::FileNotReplaced, $path);
        }

        return null;
    }

    #[\NoDiscard]
    public function delete(): ?DeleteSetupCodeFailure
    {
        $path = $this->path();
        if (is_file($path) && !@unlink($path)) {
            return $this->failed(DeleteSetupCodeFailure::FileNotDeleted, $path);
        }

        return null;
    }

    /**
     * Logs the failure with the file it concerns and returns it.
     *
     * @template F of DeleteSetupCodeFailure|WriteSetupCodeFailure
     *
     * @param F $failure
     *
     * @return F
     */
    #[\NoDiscard]
    private function failed(DeleteSetupCodeFailure|WriteSetupCodeFailure $failure, string $path): DeleteSetupCodeFailure|WriteSetupCodeFailure
    {
        $this->logger->error('Setup code file not changed', ['failure' => $failure, 'path' => $path]);

        return $failure;
    }

    private function path(): string
    {
        return $this->documentRoot.'/'.self::NAME;
    }

    private function exported(string $value): string
    {
        return var_export($value, true);
    }
}
