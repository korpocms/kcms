<?php

declare(strict_types=1);

namespace Kcms\Features\Website\DataAccess;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Website\Domain\Model\Seo;

/**
 * The JSON of the SEO attributes in a revision (ADR 022). An attribute
 * that is missing, as in revisions saved before there were any, is not
 * set.
 */
final readonly class SeoJson
{
    public static function encode(Seo $seo): string
    {
        try {
            return json_encode($seo, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        } catch (\JsonException $e) {
            throw new Unrecoverable('SEO attributes hold only texts of decoded JSON, which encode again', $e);
        }
    }

    #[\NoDiscard]
    public static function decode(string $json): DecodeSeoFailure|Seo
    {
        try {
            $stored = json_decode($json, true, flags: JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return DecodeSeoFailure::NotJson;
        }
        if (!is_array($stored)) {
            return DecodeSeoFailure::UnexpectedShape;
        }
        $searchTitle = $stored['searchTitle'] ?? '';
        $description = $stored['description'] ?? '';
        $socialTitle = $stored['socialTitle'] ?? '';
        $socialDescription = $stored['socialDescription'] ?? '';
        $isIndexed = $stored['isIndexed'] ?? true;

        return is_string($searchTitle) && is_string($description) && is_string($socialTitle) && is_string($socialDescription) && is_bool($isIndexed)
            ? new Seo($searchTitle, $description, $socialTitle, $socialDescription, $isIndexed)
            : DecodeSeoFailure::UnexpectedShape;
    }
}
