<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Meta;

use Kcms\Tools\Architecture\AlsoEnforces;
use Kcms\Tools\Architecture\ArchitectureRule;
use Kcms\Tools\Architecture\EnforcementMatrix;
use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\RuleFiles;
use Kcms\Tools\Architecture\Testing\ArchitectureTestCase;

/**
 * Checks the PHP side of the matrix: the rows whose "Automated in" column
 * names PHP against the PHP rules. The TypeScript rule of the same name
 * checks the TypeScript side, so each runtime reads only its own rules.
 * Rules that RulesSelfExplain rejects are skipped.
 *
 * @internal
 *
 * @coversNothing
 */
final class EveryMatrixRuleIsEnforced extends ArchitectureTestCase
{
    private const string RUNTIME = 'PHP';
    private const string RULES = 'backend/tests/Architecture/Rules';
    private const string NAMESPACE = 'Kcms\Tests\Architecture\Rules';
    private const string FIXTURE_MATRIX = 'Fixtures/matrix/architecture-enforcement.md';

    public function matrixId(): string
    {
        return 'ARCH-21';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Every row of the rule matrix whose Automated in column names PHP is enforced by at least one PHP architecture rule, no PHP rule enforces a row that does not name PHP, and every PHP rule enforces only rows the matrix lists.',
            why: 'The matrix is the list of rules the project relies on. A row without a rule looks enforced but is not, and a rule without a row enforces something nobody agreed on, so readers cannot find its reason.',
            howToFix: 'Add a rule for the row, or set its Automated in column to the runtimes that really check it (— for none) and describe the review or runtime check in its Enforcement column. For a rule that enforces further rows, list them with #[AlsoEnforces(...)]. Give a new rule a row in docs/architecture/architecture-enforcement.md first.',
            bad: <<<'MD'
                | ARCH-17 | Facade methods check permissions. | PHP | ... | PHP |
                (no PHP rule returns ARCH-17 or lists it in #[AlsoEnforces])
                MD,
            good: <<<'MD'
                | ARCH-17 | Facade methods check permissions. | PHP | ... | PHP |
                final readonly class FacadeMethodsCheckPermissions extends MessageRule
                { public function matrixId(): string { return 'ARCH-17'; } ... }
                MD,
        );
    }

    public function testEveryMatrixRuleIsEnforced(): void
    {
        $this->assertNoViolations(
            self::violations(
                EnforcementMatrix::fromFile(self::repositoryPath(EnforcementMatrix::PATH)),
                EnforcementMatrix::PATH,
                self::rules(self::repositoryPath(self::RULES), self::NAMESPACE),
            ),
            'Checked: '.EnforcementMatrix::PATH.' against '.self::RULES,
        );
    }

    public function testFixtureMatrixWithoutRulesIsReported(): void
    {
        $violations = self::violations(
            EnforcementMatrix::fromFile(__DIR__.'/../../'.self::FIXTURE_MATRIX),
            self::FIXTURE_MATRIX,
            self::rules(__DIR__.'/../../Fixtures/MetaRules', 'Kcms\Tests\Architecture\Fixtures\MetaRules'),
        );

        $this->assertViolationsFound($violations);
        self::assertSame([
            'Complete/EnforcesUnlistedRules.php: enforces ARCH-99, which the matrix does not list',
            'Complete/EnforcesUnlistedRules.php: enforces ARCH-98, which the matrix does not list',
            'Incomplete/MatrixIdIsMalformed.php: enforces ARCH-1, which the matrix does not list',
            self::FIXTURE_MATRIX.'#ARCH-02: names PHP in its Automated in column, but no PHP rule enforces it',
            self::FIXTURE_MATRIX.'#ARCH-03: does not name PHP in its Automated in column, but EnforcesUnlistedRules enforces it',
        ], $violations);
    }

    /**
     * @param array<string, list<string>> $rules matrix IDs by rule file
     *
     * @return list<string>
     */
    private static function violations(EnforcementMatrix $matrix, string $matrixPath, array $rules): array
    {
        $violations = [];
        $enforcedBy = [];
        foreach ($rules as $file => $matrixIds) {
            foreach ($matrixIds as $matrixId) {
                if (!$matrix->lists($matrixId)) {
                    $violations[] = sprintf('%s: enforces %s, which the matrix does not list', $file, $matrixId);
                }
                $enforcedBy[$matrixId][] = basename($file, '.php');
            }
        }

        foreach ($matrix->ids() as $matrixId) {
            $ruleNames = $enforcedBy[$matrixId] ?? [];
            $automated = $matrix->isAutomatedIn($matrixId, self::RUNTIME);
            if ($automated && [] === $ruleNames) {
                $violations[] = sprintf('%s#%s: names %s in its %s column, but no %3$s rule enforces it', $matrixPath, $matrixId, self::RUNTIME, EnforcementMatrix::COLUMN);
            } elseif (!$automated && [] !== $ruleNames) {
                $violations[] = sprintf('%s#%s: does not name %s in its %s column, but %s enforces it', $matrixPath, $matrixId, self::RUNTIME, EnforcementMatrix::COLUMN, implode(', ', array_unique($ruleNames)));
            }
        }

        return $violations;
    }

    /**
     * @return array<string, list<string>> matrix IDs by rule file
     */
    private static function rules(string $directory, string $namespace): array
    {
        $rules = [];
        foreach (RuleFiles::load($directory, $namespace) as $file => [$class, $declared]) {
            if (!$declared || !is_subclass_of($class, ArchitectureRule::class) || new \ReflectionClass($class)->isAbstract()) {
                continue;
            }
            $rules[$file] = [RuleFiles::instantiate($class)->matrixId(), ...AlsoEnforces::of($class)];
        }

        return $rules;
    }
}
