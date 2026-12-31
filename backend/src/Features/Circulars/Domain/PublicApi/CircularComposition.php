<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\PublicApi;

/**
 * What the page "Rundbrief" needs before writing (PRD 010).
 */
final readonly class CircularComposition
{
    /**
     * @param list<CircularStatus> $statuses       in the order of the statuses
     * @param list<CircularList>   $lists          every Verteiler by name
     * @param string               $authorName     the writer's name, as the mail shows it
     * @param ?string              $replyAddress   where replies go, null while the writer has no usable address
     * @param bool                 $mailConfigured whether a mail server is configured
     * @param int                  $maxFiles       the most attachments
     * @param int                  $maxTotalBytes  the most bytes of all attachments together
     */
    public function __construct(
        public array $statuses,
        public array $lists,
        public string $authorName,
        public ?string $replyAddress,
        public bool $mailConfigured,
        public int $maxFiles,
        public int $maxTotalBytes,
    ) {}
}
