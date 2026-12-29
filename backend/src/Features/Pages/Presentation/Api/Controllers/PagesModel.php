<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Features\Pages\Domain\PublicApi\BlockInput;
use Kcms\Features\Pages\Domain\PublicApi\BlockTypeView;
use Kcms\Features\Pages\Domain\PublicApi\BlockValues;
use Kcms\Features\Pages\Domain\PublicApi\FieldKind;
use Kcms\Features\Pages\Domain\PublicApi\FieldView;
use Kcms\Features\Pages\Domain\PublicApi\PageBlock;
use Kcms\Features\Pages\Domain\PublicApi\PageDraftView;
use Kcms\Features\Pages\Domain\PublicApi\PageSummaryView;
use Kcms\Features\Pages\Domain\PublicApi\RevisionProblem;
use Kcms\Features\Pages\Domain\PublicApi\RevisionProblemKind;
use Kcms\Features\Pages\Presentation\Api\Models\PagesBlock;
use Kcms\Features\Pages\Presentation\Api\Models\PagesBlockType;
use Kcms\Features\Pages\Presentation\Api\Models\PagesErrorCode;
use Kcms\Features\Pages\Presentation\Api\Models\PagesField;
use Kcms\Features\Pages\Presentation\Api\Models\PagesFieldValue;
use Kcms\Features\Pages\Presentation\Api\Models\PagesListEntry;
use Kcms\Features\Pages\Presentation\Api\Models\PagesPage;
use Kcms\Features\Pages\Presentation\Api\Models\PagesRevisionInput;

/**
 * Maps the views and refusals of the Pages feature to its API. A new kind
 * of field adds its arms to kind(), value(), and valueOf().
 */
final class PagesModel
{
    public static function entry(PageSummaryView $page): PagesListEntry
    {
        return new PagesListEntry(
            $page->id,
            $page->slug,
            $page->title,
            $page->isHomepage,
            $page->latestRevision,
            $page->publishedRevision,
            $page->savedAt->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z'),
        );
    }

    public static function page(PageDraftView $page): PagesPage
    {
        $fields = [];
        foreach ($page->blockTypes as $type) {
            $fields[$type->type] = $type->fields;
        }

        return new PagesPage(
            $page->id,
            $page->slug,
            $page->title,
            $page->isHomepage,
            $page->latestRevision,
            $page->publishedRevision,
            array_map(static fn (PageBlock $block): PagesBlock => new PagesBlock(
                $block->id,
                $block->type,
                self::values($fields[$block->type] ?? [], $block->values),
            ), $page->blocks),
            array_map(static fn (BlockTypeView $type): PagesBlockType => new PagesBlockType(
                $type->type,
                $type->label,
                array_map(self::field(...), $type->fields),
            ), $page->blockTypes),
            $page->canPublish,
        );
    }

    public static function blockInput(PagesBlock $block): BlockInput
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
    public static function violation(RevisionProblem $problem, PagesRevisionInput $input): RequestViolation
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
        };
        if (null === $problem->blockIndex) {
            return new RequestViolation('/title', $detail);
        }
        $pointer = "/blocks/{$problem->blockIndex}";
        $values = ($input->blocks[$problem->blockIndex] ?? null)->values ?? [];
        // ponytail: a path has one step until a list field exists; then follow the entries of its value here.
        $index = array_find_key($values, static fn (PagesFieldValue $value): bool => $value->name === ($problem->path[0] ?? null));

        return new RequestViolation(null === $index ? $pointer : "{$pointer}/values/{$index}", $detail);
    }

    public static function unknownPage(): Problem
    {
        return Problem::businessError(PagesErrorCode::UnknownPage->value, 'No page has this ID.');
    }

    public static function slugTaken(): Problem
    {
        return Problem::businessError(PagesErrorCode::SlugTaken->value, 'Another page has this slug.');
    }

    public static function slugReserved(): Problem
    {
        return Problem::businessError(PagesErrorCode::SlugReserved->value, 'This address belongs to another part of KCMS.');
    }

    public static function outdatedRevision(): Problem
    {
        return Problem::businessError(PagesErrorCode::OutdatedRevision->value, 'Another revision was saved in the meantime. Nothing was saved.');
    }

    public static function stillPublished(): Problem
    {
        return Problem::businessError(PagesErrorCode::StillPublished->value, 'The page is published. Unpublish it first.');
    }

    public static function isHomepage(): Problem
    {
        return Problem::businessError(PagesErrorCode::IsHomepage->value, 'The homepage stays published and is never deleted.');
    }

    public static function unknownRevision(): Problem
    {
        return Problem::businessError(PagesErrorCode::UnknownRevision->value, 'The page does not exist or has no such revision.');
    }

    private static function field(FieldView $field): PagesField
    {
        return new PagesField($field->name, $field->label, self::kind($field->kind), $field->isRequired, $field->maxLength);
    }

    /**
     * The value a block gets from the API; null does not fit any field.
     */
    private static function valueOf(PagesFieldValue $value): ?string
    {
        return $value->text;
    }

    /**
     * @param list<FieldView> $fields
     *
     * @return list<PagesFieldValue>
     */
    private static function values(array $fields, BlockValues $values): array
    {
        return array_map(static fn (FieldView $field): PagesFieldValue => self::value($field, $values), $fields);
    }

    private static function value(FieldView $field, BlockValues $values): PagesFieldValue
    {
        return match ($field->kind) {
            FieldKind::Text, FieldKind::RichText => new PagesFieldValue($field->name, text: $values->text($field->name)),
        };
    }

    /**
     * @return 'richText'|'text'
     */
    private static function kind(FieldKind $kind): string
    {
        return match ($kind) {
            FieldKind::Text => 'text',
            FieldKind::RichText => 'richText',
        };
    }
}
