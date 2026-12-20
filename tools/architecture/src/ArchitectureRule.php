<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture;

/**
 * An automated check of one rule in the architecture enforcement matrix.
 */
interface ArchitectureRule
{
    /**
     * The matrix ID of the rule this check enforces, such as "ARCH-09".
     */
    public function matrixId(): string;

    public function message(): LintRuleMessage;
}
