<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * A search of files and directories (PRD 011): every word, phrase, and
 * filter must hold. Filters of one kind combine with AND; the values of
 * one filter with OR.
 */
final readonly class FileQuery
{
    /**
     * @param list<string>        $words      each must start a word in or occur inside the name, or a folder name on its path
     * @param list<string>        $phrases    like words, as a whole
     * @param list<string>        $excluded   words and phrases the name must not contain
     * @param list<FileFilter>    $folders    folder names, or paths such as "Vorstand/Protokolle", the nodes lie below at any depth
     * @param list<FileFilter>    $uploadedBy names of people who uploaded the file or created the directory
     * @param list<FileFilter>    $changedBy  names of people who changed it last
     * @param list<FileFilter>    $formats    file extensions, such as "pdf"
     * @param list<FileDateRange> $uploaded   days of the upload or creation
     * @param list<FileDateRange> $changed    days of the last change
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
        public FileSortField $sort = FileSortField::Relevance,
        public bool $descending = false,
        public int $offset = 0,
        public int $limit = 50,
    ) {}
}
