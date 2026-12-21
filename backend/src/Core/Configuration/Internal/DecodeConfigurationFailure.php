<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The source is not a PHP file that returns an array literal: the first
 * error and the line it is on.
 */
final readonly class DecodeConfigurationFailure implements Failure
{
    public function __construct(
        public SyntaxError $error,
        public int $line,
    ) {}
}
