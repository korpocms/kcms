<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\PhpStan;

use PhpParser\Node;
use PHPStan\Analyser\DependencyTracker;
use PHPStan\Analyser\Scope;
use PHPStan\Node\FileNode;
use PHPStan\Rules\Rule;

/**
 * Reports nothing. It declares that every analysed file depends on what
 * the architecture rules are built from: the allow-list and the code in
 * tools/architecture. The PHPStan result cache sees neither on its own,
 * so without this it would keep reporting what the old rules found.
 *
 * @implements Rule<FileNode>
 */
final readonly class TrackRuleInputs implements Rule
{
    public function __construct(
        private string $allowListPath,
        private string $toolsSourcePath,
    ) {}

    public function getNodeType(): string
    {
        return FileNode::class;
    }

    /**
     * @param DependencyTracker&Scope $scope
     */
    public function processNode(Node $node, Scope $scope): array
    {
        $scope->trackFileDependency($this->allowListPath);
        $scope->trackDirectoryDependency($this->toolsSourcePath, '*.php');

        return [];
    }
}
