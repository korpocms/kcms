<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture;

/**
 * An automated check of one rule in the architecture enforcement matrix.
 * A check that enforces further matrix rules lists their IDs with the
 * AlsoEnforces attribute.
 */
interface ArchitectureRule
{
    /**
     * The matrix ID of the rule this check enforces, such as "ARCH-09".
     */
    public function matrixId(): string;

    public function message(): LintRuleMessage;
}
