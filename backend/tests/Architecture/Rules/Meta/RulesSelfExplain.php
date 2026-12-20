<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Meta;

use Kcms\Tools\Architecture\ArchitectureRule;
use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\RuleFiles;
use Kcms\Tools\Architecture\Testing\ArchitectureTestCase;

/**
 * Covers all three kinds of PHP rules: PHPUnit rules, PHPat tests, and
 * custom PHPStan rules. Each is created without its constructor, so the
 * check needs no PHPStan container.
 *
 * @internal
 *
 * @coversNothing
 */
final class RulesSelfExplain extends ArchitectureTestCase
{
    private const string RULES = 'backend/tests/Architecture/Rules';
    private const string NAMESPACE = 'Kcms\Tests\Architecture\Rules';
    private const string FIXTURE_NAMESPACE = 'Kcms\Tests\Architecture\Fixtures\MetaRules';
    private const string MATRIX_ID = '/^ARCH-\d{2}$/';

    public function matrixId(): string
    {
        return 'ARCH-20';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Every class in backend/tests/Architecture/Rules implements ArchitectureRule, is named like its file, names the matrix rule it enforces in the form ARCH-NN, and has a message with every field filled and different bad and good examples. matrixId() and message() do not depend on constructor arguments.',
            why: 'A failing rule is often read by someone who did not write it, or by a coding agent. Its message is the only explanation they get: without the reason, the fix, and a contrasting pair of examples, they work around the rule instead of following it. The matrix ID links the failure to the agreed rule and its ADR.',
            howToFix: 'Extend ArchitectureTestCase for a PHPUnit rule or MessageRule for a PHPStan rule, or implement ArchitectureRule for a PHPat test. Return the ID of the rule in docs/architecture/architecture-enforcement.md and a LintRuleMessage with every field filled; show a violation in bad and its fix in good. Name the class like its file, and write the message from constants, not from constructor arguments.',
            bad: <<<'PHP'
                public function matrixId(): string { return 'ARCH-1'; }

                public function message(): LintRuleMessage
                {
                    return new LintRuleMessage(rule: 'No cURL.', why: '', howToFix: '', bad: 'curl_init();', good: 'curl_init();');
                }
                PHP,
            good: <<<'PHP'
                public function matrixId(): string { return 'ARCH-12'; }

                public function message(): LintRuleMessage
                {
                    return new LintRuleMessage(
                        rule: 'cURL is called only in Core/Network/Internal.',
                        why: 'The Network module guards against loopback requests.',
                        howToFix: 'Send requests through the PublicApi of the core Network module.',
                        bad: 'curl_init($url);',
                        good: '$this->http->get($url);',
                    );
                }
                PHP,
        );
    }

    public function testRulesExplainThemselves(): void
    {
        $this->assertNoViolations(
            self::violations(self::repositoryPath(self::RULES), self::NAMESPACE),
            'Checked: '.self::RULES,
        );
    }

    public function testFixtureRulesWithoutExplanationAreReported(): void
    {
        $violations = self::violations(__DIR__.'/../../Fixtures/MetaRules', self::FIXTURE_NAMESPACE);

        $this->assertViolationsFound($violations);
        self::assertSame([
            'Incomplete/ExamplesAreIdentical.php: shows the same code as bad and good example',
            'Incomplete/MatrixIdIsMalformed.php: has the matrix ID "ARCH-1"; use the form ARCH-NN',
            'Incomplete/MessageHasNoWhy.php: has an incomplete message: Lint rule message field "why" must not be empty.',
            'Incomplete/MessageNeedsConstructor.php: needs its constructor to describe itself: Typed property '.self::FIXTURE_NAMESPACE.'\Incomplete\MessageNeedsConstructor::$subject must not be accessed before initialization',
            'Incomplete/Misnamed.php: declares no class '.self::FIXTURE_NAMESPACE.'\Incomplete\Misnamed; name the class like its file',
            'Incomplete/NotARule.php: '.self::FIXTURE_NAMESPACE.'\Incomplete\NotARule does not implement '.ArchitectureRule::class,
        ], $violations);
    }

    /**
     * @return list<string>
     */
    private static function violations(string $directory, string $namespace): array
    {
        $violations = [];
        foreach (RuleFiles::load($directory, $namespace) as $file => [$class, $declared]) {
            $problems = $declared ? self::problems($class) : [sprintf('declares no class %s; name the class like its file', $class)];
            foreach ($problems as $problem) {
                $violations[] = $file.': '.$problem;
            }
        }

        return $violations;
    }

    /**
     * @return list<string>
     */
    private static function problems(string $class): array
    {
        if (!is_subclass_of($class, ArchitectureRule::class)) {
            return [sprintf('%s does not implement %s', $class, ArchitectureRule::class)];
        }
        if (new \ReflectionClass($class)->isAbstract()) {
            return [sprintf('%s is abstract; keep shared code in tools/architecture/src', $class)];
        }

        $rule = RuleFiles::instantiate($class);

        try {
            $matrixId = $rule->matrixId();
            $message = $rule->message();
        } catch (\InvalidArgumentException $exception) {
            return ['has an incomplete message: '.$exception->getMessage()];
        } catch (\Error $error) {
            return ['needs its constructor to describe itself: '.$error->getMessage()];
        }

        $problems = [];
        if (1 !== preg_match(self::MATRIX_ID, $matrixId)) {
            $problems[] = sprintf('has the matrix ID "%s"; use the form ARCH-NN', $matrixId);
        }
        if (trim($message->bad) === trim($message->good)) {
            $problems[] = 'shows the same code as bad and good example';
        }

        return $problems;
    }
}
