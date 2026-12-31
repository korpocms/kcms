<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Internal;

use Kcms\Features\Circulars\Domain\Extensions\AudienceList;

/**
 * What the page needs before writing: the statuses and the Verteiler
 * with their numbers, how the mail will appear, and whether it can be sent.
 */
final readonly class Overview
{
    /**
     * @param list<StatusCount>  $statuses     in the order of the statuses
     * @param list<AudienceList> $lists        by name
     * @param ?string            $replyAddress null while the writer has no usable address
     */
    public function __construct(
        public array $statuses,
        public array $lists,
        public string $authorName,
        public ?string $replyAddress,
        public bool $mailConfigured,
    ) {}
}
