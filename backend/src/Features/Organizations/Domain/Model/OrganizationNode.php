<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * An organization as the register's references between organizations
 * see it: its slug, its mother, and the organization it merged into,
 * each null without one.
 */
final readonly class OrganizationNode
{
    public function __construct(
        public string $id,
        public string $slug,
        public ?string $motherId,
        public ?string $mergedIntoId,
    ) {}
}
