<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture;

use Kcms\Tools\Architecture\Testing\FixtureRun;
use Kcms\Tools\Architecture\Testing\FixtureViolation;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Proves that the PHPStan architecture rules report exactly the expected
 * violations in the fixture source tree. Each rule has its own file in
 * Fixtures/expected/, named after the rule:
 *
 *     { "matrixId": "ARCH-15", "violations": [{ "file": "...", "dependsOn": "..." }] }
 *
 * An entry names the file relative to Fixtures/src (fixture packages as
 * "../packages/...") and either the class
 * a dependency rule reports ("dependsOn") or the full error ("message").
 *
 * @internal
 *
 * @coversNothing
 */
final class FixturesTest extends TestCase
{
    private const string EXPECTED_DIRECTORY = __DIR__.'/Fixtures/expected';

    /**
     * @param list<string> $expected
     */
    #[DataProvider('rules')]
    public function testRuleReportsExactlyTheExpectedViolations(string $ruleName, string $matrixId, array $expected): void
    {
        $reported = array_values(array_filter(
            FixtureRun::violations(),
            static fn (FixtureViolation $violation): bool => $violation->isReportedBy($ruleName),
        ));

        $actual = array_values(array_unique(array_map(self::key(...), $reported)));
        sort($actual);
        sort($expected);
        self::assertSame($expected, $actual, sprintf('%s must report exactly the violations in expected/%s.json.', $ruleName, $ruleName));

        $header = sprintf('[%s] %s: ', $matrixId, $ruleName);
        foreach ($reported as $violation) {
            self::assertStringStartsWith($header, $violation->tip, sprintf('%s must print its formatted message for %s.', $ruleName, $violation->describe()));
        }
    }

    /**
     * @return iterable<string, array{string, string, list<string>}>
     */
    public static function rules(): iterable
    {
        foreach (self::expectedFiles() as $ruleName => $path) {
            $data = json_decode((string) file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
            if (!is_array($data) || !is_string($data['matrixId'] ?? null) || !is_array($data['violations'] ?? null)) {
                throw new \UnexpectedValueException(sprintf('%s must have a "matrixId" and a "violations" list.', $path));
            }

            $expected = [];
            foreach ($data['violations'] as $entry) {
                $file = is_array($entry) ? ($entry['file'] ?? null) : null;
                $detail = is_array($entry) ? ($entry['dependsOn'] ?? $entry['message'] ?? null) : null;
                if (!is_string($file) || !is_string($detail)) {
                    throw new \UnexpectedValueException(sprintf('Every violation in %s needs a "file" and a "dependsOn" or "message".', $path));
                }
                $expected[] = $file.' → '.$detail;
            }

            yield $ruleName => [$ruleName, $data['matrixId'], $expected];
        }
    }

    public function testEveryReportedViolationIsExpected(): void
    {
        $ruleNames = array_keys(self::expectedFiles());
        $unexpected = array_values(array_filter(
            FixtureRun::violations(),
            static function (FixtureViolation $violation) use ($ruleNames): bool {
                foreach ($ruleNames as $ruleName) {
                    if ($violation->isReportedBy($ruleName)) {
                        return false;
                    }
                }

                return true;
            },
        ));

        self::assertSame([], array_map(static fn (FixtureViolation $violation): string => $violation->describe(), $unexpected), 'PHPStan reported errors in the fixtures that belong to no expected/<Rule>.json file.');
    }

    /**
     * @return array<string, string> paths by rule name
     */
    private static function expectedFiles(): array
    {
        $files = [];
        foreach (glob(self::EXPECTED_DIRECTORY.'/*.json') ?: [] as $path) {
            $files[basename($path, '.json')] = $path;
        }

        return $files;
    }

    private static function key(FixtureViolation $violation): string
    {
        return $violation->file.' → '.($violation->dependsOn() ?? $violation->message);
    }
}
