<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture;

/**
 * The explanation an architecture rule prints when it fails: what the rule
 * says, why it exists, how to fix a violation, and a bad and a good example.
 */
final readonly class LintRuleMessage
{
    public function __construct(
        public string $rule,
        public string $why,
        public string $howToFix,
        public string $bad,
        public string $good,
    ) {
        foreach (['rule' => $rule, 'why' => $why, 'howToFix' => $howToFix, 'bad' => $bad, 'good' => $good] as $field => $value) {
            if ('' === trim($value)) {
                throw new \InvalidArgumentException(sprintf('Lint rule message field "%s" must not be empty.', $field));
            }
        }
    }

    /**
     * Formats the message for a failing rule. Facts describe the concrete
     * failure, such as the list of violations, and are left out when empty.
     */
    public function format(string $ruleName, string $matrixId, string $facts = ''): string
    {
        $sections = [
            sprintf('[%s] %s: %s', $matrixId, $ruleName, $this->rule),
            'WHY: '.$this->why,
            'HOW TO FIX: '.$this->howToFix,
        ];
        if ('' !== trim($facts)) {
            $sections[] = trim($facts);
        }
        $sections[] = "✗ BAD:\n".$this->bad;
        $sections[] = "✓ GOOD:\n".$this->good;

        return implode("\n\n", $sections);
    }
}
