<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\PhpStan;

use PhpParser\Node;

/**
 * Base class of the rules that check all application code, not only the
 * source tree (ADR 037).
 *
 * @template TNode of Node
 *
 * @extends MessageRule<TNode>
 */
abstract readonly class ApplicationCodeRule extends MessageRule
{
    public function __construct(
        SourceTree $sourceTree,
        protected ApplicationCode $applicationCode,
    ) {
        parent::__construct($sourceTree);
    }

    protected function checks(string $file): bool
    {
        return $this->applicationCode->contains($file);
    }
}
