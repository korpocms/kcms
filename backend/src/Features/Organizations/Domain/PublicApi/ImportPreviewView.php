<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * What importing a file would do, by the order of the file: the entries it
 * adds, the ambiguous ones too, those that change organizations imported
 * earlier, those that take over organizations without a source, how many
 * it leaves unchanged, the colours the palette does not know, and the
 * keys no organization has.
 */
final readonly class ImportPreviewView
{
    /**
     * @param list<ImportItemView>       $added
     * @param list<ImportChangeView>     $changed
     * @param list<ImportTakeoverView>   $takenOver
     * @param list<ImportItemView>       $ambiguous
     * @param list<string>               $unknownColours
     * @param list<ImportUnresolvedView> $unresolved
     */
    public function __construct(
        public array $added,
        public array $changed,
        public array $takenOver,
        public array $ambiguous,
        public int $unchanged,
        public array $unknownColours,
        public array $unresolved,
    ) {}
}
