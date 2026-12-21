<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Ports;

use Kcms\Features\Installation\Domain\Model\SetupCode;

/**
 * The file kcms-setup-code.php in the document root, which the
 * administrator reads through FTP (ADR 025).
 */
interface SetupCodeFile
{
    /**
     * The code in the file, or null if the file is missing or holds no
     * valid code.
     */
    public function read(): ?SetupCode;

    /**
     * Null on success.
     */
    #[\NoDiscard]
    public function write(SetupCode $code): ?WriteSetupCodeFailure;

    /**
     * Null on success, also if the file is missing.
     */
    #[\NoDiscard]
    public function delete(): ?DeleteSetupCodeFailure;
}
