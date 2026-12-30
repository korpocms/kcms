<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Import;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * A file to import in the KCMS format for organizations, version 1
 * (PRD 015; organizations-import.v1.schema.json): the source it comes
 * from, such as kv-verbandsverzeichnis, and its entries in its order.
 */
final readonly class ImportFile
{
    public const string FORMAT = 'kcms.organizations';

    public const int VERSION = 1;

    /**
     * @param list<ImportEntry> $entries
     */
    public function __construct(
        public string $source,
        public array $entries,
    ) {}

    /**
     * Reads the bytes of the file, or names the first place where it is
     * wrong. An entry is wrong too where the register would not take it,
     * such as a founding date that does not exist or a single stripe.
     *
     * @param int $currentYear the latest founding year the register takes
     */
    #[\NoDiscard]
    public static function parse(string $bytes, int $currentYear): ParseImportFileFailure|self
    {
        $reader = new ImportFileReader($currentYear);
        $file = $reader->read($bytes);

        return $file ?? $reader->failure ?? throw new Unrecoverable('the reader names a problem for every file it does not read');
    }
}
