<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * A directory or a file of the Dateiablage (ADR 040). A node without a
 * parent is a root. Only files have a media type and a size.
 */
final readonly class Node
{
    /**
     * @param string $createdBy the account that created the node
     * @param string $updatedBy the account that changed it last
     */
    public function __construct(
        public string $id,
        public ?string $parentId,
        public NodeKind $kind,
        public NodeName $name,
        public ?string $mediaType,
        public ?int $size,
        public string $createdBy,
        public \DateTimeImmutable $createdAt,
        public string $updatedBy,
        public \DateTimeImmutable $updatedAt,
    ) {}

    public function isDirectory(): bool
    {
        return NodeKind::Directory === $this->kind;
    }
}
