<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\PhpStan;

use Kcms\Tools\Architecture\ArchitectureRule;
use PhpParser\Node;
use PHPStan\Analyser\Scope;
use PHPStan\Rules\IdentifierRuleError;
use PHPStan\Rules\Rule;
use PHPStan\Rules\RuleErrorBuilder;

/**
 * Base class of every custom PHPStan architecture rule. Rules report only
 * through violations(), so every error carries the rule's formatted
 * message as its tip and the identifier "kcms.<ruleName>". Only files in
 * the checked source tree are analysed, unless a rule checks other files.
 *
 * @template TNode of Node
 *
 * @implements Rule<TNode>
 */
abstract readonly class MessageRule implements Rule, ArchitectureRule
{
    public function __construct(protected SourceTree $sourceTree) {}

    /**
     * @param TNode $node
     *
     * @return list<IdentifierRuleError>
     */
    final public function processNode(Node $node, Scope $scope): array
    {
        if (!$this->checks($scope->getFile())) {
            return [];
        }

        $ruleName = substr(static::class, (int) strrpos(static::class, '\\') + 1);
        $errors = [];
        foreach ($this->violations($node, $scope) as $violation) {
            $error = RuleErrorBuilder::message($violation->text)
                ->identifier('kcms.'.lcfirst($ruleName))
                ->tip(PhpStanTip::fromMessage($this->message()->format($ruleName, $this->matrixId(), $violation->facts)))
            ;
            if (null !== $violation->file) {
                $error = $error->file($violation->file)->line($violation->line ?? 1);
            }
            $errors[] = $error->build();
        }

        return $errors;
    }

    /**
     * Whether the rule checks a file: by default, whether it lies in the
     * checked source tree.
     */
    protected function checks(string $file): bool
    {
        return $this->sourceTree->contains($file);
    }

    /**
     * Finds the violations in a node of a file in the checked source tree.
     *
     * @param TNode $node
     *
     * @return list<Violation>
     */
    abstract protected function violations(Node $node, Scope $scope): array;
}
