<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Features\Website\Domain\PublicApi\BlockInput;
use Kcms\Features\Website\Domain\PublicApi\BlockTypeView;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Domain\PublicApi\FieldKind;
use Kcms\Features\Website\Domain\PublicApi\FieldView;
use Kcms\Features\Website\Domain\PublicApi\PageBlock;
use Kcms\Features\Website\Domain\PublicApi\PageDraftView;
use Kcms\Features\Website\Domain\PublicApi\PageSeo;
use Kcms\Features\Website\Domain\PublicApi\PageSummaryView;
use Kcms\Features\Website\Domain\PublicApi\RevisionProblem;
use Kcms\Features\Website\Domain\PublicApi\RevisionProblemKind;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteBlock;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteBlockType;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteErrorCode;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteField;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteFieldValue;
use Kcms\Features\Website\Presentation\Api\Models\WebsitePage;
use Kcms\Features\Website\Presentation\Api\Models\WebsitePageListEntry;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteRevisionInput;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteSeo;

/**
 * Maps the views and refusals of the Website feature to its API. A new kind
 * of field adds its arms to kind(), value(), and valueOf().
 */
final class WebsiteModel
{
    public static function entry(PageSummaryView $page): WebsitePageListEntry
    {
        return new WebsitePageListEntry(
            $page->id,
            $page->slug,
            $page->title,
            $page->isHomepage,
            $page->latestRevision,
            $page->publishedRevision,
            $page->savedAt->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z'),
        );
    }

    public static function page(PageDraftView $page): WebsitePage
    {
        $fields = [];
        foreach ($page->blockTypes as $type) {
            $fields[$type->type] = $type->fields;
        }

        return new WebsitePage(
            $page->id,
            $page->slug,
            $page->title,
            $page->isHomepage,
            $page->latestRevision,
            $page->publishedRevision,
            array_map(static fn (PageBlock $block): WebsiteBlock => new WebsiteBlock(
                $block->id,
                $block->type,
                self::values($fields[$block->type] ?? [], $block->values),
            ), $page->blocks),
            array_map(static fn (BlockTypeView $type): WebsiteBlockType => new WebsiteBlockType(
                $type->type,
                $type->label,
                array_map(self::field(...), $type->fields),
            ), $page->blockTypes),
            $page->canPublish,
            new WebsiteSeo($page->seo->searchTitle, $page->seo->description, $page->seo->socialTitle, $page->seo->socialDescription, $page->seo->isIndexed),
        );
    }

    /**
     * @return null|PageSeo null keeps the attributes of the latest revision
     */
    public static function seoInput(?WebsiteSeo $seo): ?PageSeo
    {
        return null === $seo ? null : new PageSeo($seo->searchTitle, $seo->description, $seo->socialTitle, $seo->socialDescription, $seo->isIndexed);
    }

    public static function blockInput(WebsiteBlock $block): BlockInput
    {
        $values = [];
        foreach ($block->values as $value) {
            $values[$value->name] = self::valueOf($value);
        }

        return new BlockInput($block->id, $block->type, $values);
    }

    /**
     * The problem as an invalid field of the request: at the value where
     * the block has one, else at the block.
     */
    public static function violation(RevisionProblem $problem, WebsiteRevisionInput $input): RequestViolation
    {
        $detail = match ($problem->kind) {
            RevisionProblemKind::IdMalformed => 'A block ID has 1 to 64 letters, digits, and hyphens.',
            RevisionProblemKind::IdDuplicate => 'An earlier block has the same ID.',
            RevisionProblemKind::TypeUnknown => 'This release has no such block type.',
            RevisionProblemKind::ChildrenNotAllowed => 'The block cannot contain blocks.',
            RevisionProblemKind::FieldUnknown => 'The block type has no such field.',
            RevisionProblemKind::ValueMissing => 'A value is required.',
            RevisionProblemKind::ValueOfWrongType => 'The value does not fit the kind of the field.',
            RevisionProblemKind::ValueTooLong => 'The text is too long.',
            RevisionProblemKind::ValueNotOneLine => 'The text has more than one line.',
            RevisionProblemKind::ValueOutOfRange => 'The number is outside the bounds of the field.',
        };
        if (null === $problem->blockIndex) {
            return new RequestViolation('/'.implode('/', $problem->path), $detail);
        }
        $pointer = "/blocks/{$problem->blockIndex}";
        $values = ($input->blocks[$problem->blockIndex] ?? null)->values ?? [];
        // ponytail: a path has one step until a list field exists; then follow the entries of its value here.
        $index = array_find_key($values, static fn (WebsiteFieldValue $value): bool => $value->name === ($problem->path[0] ?? null));

        return new RequestViolation(null === $index ? $pointer : "{$pointer}/values/{$index}", $detail);
    }

    public static function unknownPage(): Problem
    {
        return Problem::businessError(WebsiteErrorCode::UnknownPage->value, 'No page has this ID.');
    }

    public static function slugTaken(): Problem
    {
        return Problem::businessError(WebsiteErrorCode::SlugTaken->value, 'Another page has this slug.');
    }

    public static function slugMalformed(): Problem
    {
        return Problem::fromViolations([new RequestViolation('/slug', 'The slug has 1 to 100 lower-case letters, digits, and inner hyphens.')]);
    }

    public static function slugReserved(): Problem
    {
        return Problem::businessError(WebsiteErrorCode::SlugReserved->value, 'This address belongs to another part of KCMS.');
    }

    public static function outdatedRevision(): Problem
    {
        return Problem::businessError(WebsiteErrorCode::OutdatedRevision->value, 'Another revision was saved in the meantime. Nothing was saved.');
    }

    public static function stillPublished(): Problem
    {
        return Problem::businessError(WebsiteErrorCode::StillPublished->value, 'The page is published. Unpublish it first.');
    }

    public static function isHomepage(): Problem
    {
        return Problem::businessError(WebsiteErrorCode::IsHomepage->value, 'The homepage stays published and is never deleted.');
    }

    public static function notPublished(): Problem
    {
        return Problem::businessError(WebsiteErrorCode::NotPublished->value, 'Only a published page can be the homepage.');
    }

    public static function unknownRevision(): Problem
    {
        return Problem::businessError(WebsiteErrorCode::UnknownRevision->value, 'The page does not exist or has no such revision.');
    }

    private static function field(FieldView $field): WebsiteField
    {
        return new WebsiteField($field->name, $field->label, self::kind($field->kind), $field->isRequired, $field->maxLength, $field->minimum, $field->maximum, $field->default);
    }

    /**
     * The value a block gets from the API; null does not fit any field.
     */
    private static function valueOf(WebsiteFieldValue $value): int|string|null
    {
        return $value->text ?? $value->number;
    }

    /**
     * @param list<FieldView> $fields
     *
     * @return list<WebsiteFieldValue>
     */
    private static function values(array $fields, BlockValues $values): array
    {
        return array_map(static fn (FieldView $field): WebsiteFieldValue => self::value($field, $values), $fields);
    }

    private static function value(FieldView $field, BlockValues $values): WebsiteFieldValue
    {
        return match ($field->kind) {
            FieldKind::Text, FieldKind::RichText => new WebsiteFieldValue($field->name, text: $values->text($field->name)),
            FieldKind::Number => new WebsiteFieldValue($field->name, number: $values->number($field->name) ?? $field->default),
        };
    }

    /**
     * @return 'number'|'richText'|'text'
     */
    private static function kind(FieldKind $kind): string
    {
        return match ($kind) {
            FieldKind::Text => 'text',
            FieldKind::RichText => 'richText',
            FieldKind::Number => 'number',
        };
    }
}
