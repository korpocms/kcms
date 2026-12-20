/**
 * The explanation an architecture rule prints when it fails: what the rule
 * says, why it exists, how to fix a violation, and a bad and a good example.
 * Mirrors tools/architecture/src/LintRuleMessage.php.
 */
export type LintRuleMessage = {
  readonly rule: string;
  readonly why: string;
  readonly howToFix: string;
  readonly bad: string;
  readonly good: string;
};

/**
 * Formats the message for a failing rule in the same layout as the PHP
 * rules. Facts describe the concrete failure, such as the list of
 * violations, and are left out when empty.
 */
export function formatMessage(
  ruleName: string,
  matrixId: string,
  message: LintRuleMessage,
  facts = "",
): string {
  for (const [field, value] of Object.entries(message)) {
    if (value.trim() === "") {
      throw new Error(`Lint rule message field "${field}" must not be empty.`);
    }
  }

  const sections = [
    `[${matrixId}] ${ruleName}: ${message.rule}`,
    `WHY: ${message.why}`,
    `HOW TO FIX: ${message.howToFix}`,
  ];
  if (facts.trim() !== "") {
    sections.push(facts.trim());
  }
  sections.push(`✗ BAD:\n${message.bad}`);
  sections.push(`✓ GOOD:\n${message.good}`);

  return sections.join("\n\n");
}
