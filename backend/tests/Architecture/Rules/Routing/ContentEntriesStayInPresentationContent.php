<?php

declare(strict_types=1);

namespace Kcms\Tests\Architecture\Rules\Routing;

use Kcms\Tools\Architecture\LintRuleMessage;
use Kcms\Tools\Architecture\PhpStan\MessageRule;
use Kcms\Tools\Architecture\PhpStan\SourceTree;
use Kcms\Tools\Architecture\PhpStan\Violation;
use PhpParser\Node;
use PHPStan\Analyser\Scope;
use PHPStan\Node\InClassNode;

/**
 * A PHPStan rule that runs during `composer analyse`. It finds every
 * class of the source tree that implements the content entry interface
 * of core Http.
 *
 * @extends MessageRule<InClassNode>
 */
final readonly class ContentEntriesStayInPresentationContent extends MessageRule
{
    private const string ENTRY_UNIT = 'feature:presentation.content-entry';

    /**
     * @param string $entryInterface the ContentEntry interface of core Http
     */
    public function __construct(
        SourceTree $sourceTree,
        private string $entryInterface,
    ) {
        parent::__construct($sourceTree);
    }

    public function matrixId(): string
    {
        return 'ARCH-39';
    }

    public function message(): LintRuleMessage
    {
        return new LintRuleMessage(
            rule: 'Only classes directly in a feature\'s Presentation/Content/ implement ContentEntry of Core/Http/PublicApi.',
            why: 'A content entry delivers a feature\'s content below /content/<prefix>/ (ADR 041). In Presentation/Content/ the dependency rules let it reach its feature only through the facade, which checks the permissions; anywhere else it could read the domain or the data access directly and deliver content past every check.',
            howToFix: 'Move the class to Features/<Feature>/Presentation/Content/<Feature>ContentEntry.php, let it call the feature\'s facade only, and register it in Kernel::contentEntries().',
            bad: <<<'PHP'
                namespace Kcms\Features\Files\Presentation\Api;

                final readonly class FilesContentEntry implements ContentEntry {}
                PHP,
            good: <<<'PHP'
                namespace Kcms\Features\Files\Presentation\Content;

                final readonly class FilesContentEntry implements ContentEntry {}
                PHP,
        );
    }

    public function getNodeType(): string
    {
        return InClassNode::class;
    }

    protected function violations(Node $node, Scope $scope): array
    {
        $class = $node->getClassReflection();
        $unit = $this->sourceTree->unitOf($scope->getFile());
        if (null === $unit || !$class->isClass() || !$class->implementsInterface($this->entryInterface) || self::ENTRY_UNIT === $unit->unitId) {
            return [];
        }

        return [new Violation(
            sprintf('%s implements %s outside a feature\'s Presentation/Content/.', $class->getName(), $this->entryInterface),
            sprintf('It lies in the unit %s; content entries belong to %s.', $unit->unitId, self::ENTRY_UNIT),
        )];
    }
}
