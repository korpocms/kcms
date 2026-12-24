<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Features\Files\Domain\Model\NodeSortField;

/**
 * What a search of files and directories asks for (PRD 011): every
 * word, phrase, and filter must hold.
 */
final readonly class FileCriteria
{
    /**
     * @param list<string>     $words      each must start a word in or occur inside the name, or a folder name on the path
     * @param list<string>     $phrases    like words, as a whole
     * @param list<string>     $excluded   words and phrases the name must not contain
     * @param list<FilterTerm> $folders    folder names or paths the nodes lie below, at any depth
     * @param list<FilterTerm> $uploadedBy names of people who uploaded a file or created a directory
     * @param list<FilterTerm> $changedBy  names of people who changed it last
     * @param list<FilterTerm> $formats    file extensions without the dot
     * @param list<DayRange>   $uploaded
     * @param list<DayRange>   $changed
     * @param ?NodeSortField   $sort       null for relevance
     */
    public function __construct(
        public array $words = [],
        public array $phrases = [],
        public array $excluded = [],
        public array $folders = [],
        public array $uploadedBy = [],
        public array $changedBy = [],
        public array $formats = [],
        public array $uploaded = [],
        public array $changed = [],
        public ?NodeSortField $sort = null,
        public bool $descending = false,
        public int $offset = 0,
        public int $limit = 50,
    ) {}
}
