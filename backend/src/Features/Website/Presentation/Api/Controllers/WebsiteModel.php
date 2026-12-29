<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Features\Website\Domain\PublicApi\BlockInput;
use Kcms\Features\Website\Domain\PublicApi\BlockTypeView;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Domain\PublicApi\FieldKind;
use Kcms\Features\Website\Domain\PublicApi\FieldOptionView;
use Kcms\Features\Website\Domain\PublicApi\FieldView;
use Kcms\Features\Website\Domain\PublicApi\ImageValue;
use Kcms\Features\Website\Domain\PublicApi\LinkValue;
use Kcms\Features\Website\Domain\PublicApi\MediaPageView;
use Kcms\Features\Website\Domain\PublicApi\MediaView;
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
use Kcms\Features\Website\Presentation\Api\Models\WebsiteFieldOption;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteFieldValue;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteImage;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteImagePage;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteImageValue;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteLinkValue;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteListEntry;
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
            new WebsiteSeo($page->seo->searchTitle, $page->seo->description, $page->seo->socialTitle, $page->seo->socialDescription, $page->seo->isIndexed, self::imageValue($page->seo->image)),
        );
    }

    /**
     * @return null|PageSeo null keeps the attributes of the latest revision
     */
    public static function seoInput(?WebsiteSeo $seo): ?PageSeo
    {
        return null === $seo ? null : new PageSeo($seo->searchTitle, $seo->description, $seo->socialTitle, $seo->socialDescription, $seo->isIndexed, new ImageValue($seo->image->id, $seo->image->alt, $seo->image->isDecorative));
    }

    public static function blockInput(WebsiteBlock $block): BlockInput
    {
        return new BlockInput($block->id, $block->type, self::valuesOf($block->values));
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
            RevisionProblemKind::ImageUnknown => 'No image has this ID.',
            RevisionProblemKind::AltMissing => 'The image needs an alternative text unless it is decorative.',
            RevisionProblemKind::LinkIncomplete => 'A link needs a label and a target.',
            RevisionProblemKind::PageUnknown => 'The link leads to a page that does not exist.',
            RevisionProblemKind::AddressInvalid => 'The address must start with https://, mailto:, or tel:.',
            RevisionProblemKind::TooFewEntries => 'The list has too few entries.',
            RevisionProblemKind::TooManyEntries => 'The list has too many entries.',
            RevisionProblemKind::ValueOutOfRange => 'The number is outside the bounds of the field.',
        };
        if (null === $problem->blockIndex) {
            return new RequestViolation('/'.implode('/', $problem->path), $detail);
        }
        $values = ($input->blocks[$problem->blockIndex] ?? null)->values ?? [];

        return new RequestViolation("/blocks/{$problem->blockIndex}".self::pointer($values, $problem->path), $detail);
    }

    public static function image(MediaView $image): WebsiteImage
    {
        return new WebsiteImage(
            $image->id,
            $image->name,
            $image->width,
            $image->height,
            array_map(static fn (MediaPageView $page): WebsiteImagePage => new WebsiteImagePage($page->id, $page->title), $image->pages),
        );
    }

    public static function unknownImage(): Problem
    {
        return Problem::businessError(WebsiteErrorCode::UnknownImage->value, 'No image has this ID.');
    }

    /**
     * @param non-empty-list<MediaPageView> $pages
     */
    public static function imageInUse(array $pages): Problem
    {
        $titles = implode(', ', array_map(static fn (MediaPageView $page): string => "\"{$page->title}\"", $pages));

        return Problem::businessError(WebsiteErrorCode::ImageInUse->value, "These pages show the image: {$titles}.");
    }

    public static function unsupportedImage(): Problem
    {
        return Problem::businessError(WebsiteErrorCode::UnsupportedImage->value, 'The file is no JPEG, PNG, or WebP, or cannot be read.');
    }

    public static function imageTooLarge(): Problem
    {
        return Problem::businessError(WebsiteErrorCode::ImageTooLarge->value, 'A side of the image has more than 4000 pixels.');
    }

    public static function processingUnavailable(): Problem
    {
        return Problem::businessError(WebsiteErrorCode::ProcessingUnavailable->value, 'The server cannot process images. PHP needs the gd extension.');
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

    /**
     * Leads from the values to the one at the path, as far as the request
     * has it.
     *
     * @param list<WebsiteFieldValue> $values
     * @param list<int|string>        $path
     */
    private static function pointer(array $values, array $path): string
    {
        $index = array_find_key($values, static fn (WebsiteFieldValue $value): bool => $value->name === ($path[0] ?? null));
        if (null === $index) {
            return '';
        }
        $entry = $path[1] ?? null;

        // The path goes on with an entry and one of its fields for a value inside a list.
        return "/values/{$index}".(is_int($entry) ? "/list/{$entry}".self::pointer(($values[$index]->list[$entry] ?? null)->values ?? [], array_slice($path, 2)) : '');
    }

    private static function field(FieldView $field): WebsiteField
    {
        return new WebsiteField(
            $field->name,
            $field->label,
            self::kind($field->kind),
            $field->isRequired,
            $field->maxLength,
            $field->minimum,
            $field->maximum,
            $field->default,
            null === $field->options ? null : array_map(static fn (FieldOptionView $option): WebsiteFieldOption => new WebsiteFieldOption($option->value, $option->label), $field->options),
            $field->entryLabel,
            null === $field->fields ? null : array_map(self::field(...), $field->fields),
            $field->minEntries,
            $field->maxEntries,
        );
    }

    /**
     * @param list<WebsiteFieldValue> $values
     *
     * @return array<string, mixed> by the name of their field
     */
    private static function valuesOf(array $values): array
    {
        $byName = [];
        foreach ($values as $value) {
            $byName[$value->name] = self::valueOf($value);
        }

        return $byName;
    }

    /**
     * The value a block gets from the API; null counts as no value.
     *
     * @return null|array<mixed>|int|string
     */
    private static function valueOf(WebsiteFieldValue $value): array|int|string|null
    {
        return match (true) {
            null !== $value->image => ['id' => $value->image->id, 'alt' => $value->image->alt, 'isDecorative' => $value->image->isDecorative],
            null !== $value->link => ['label' => $value->link->label, 'pageId' => $value->link->pageId, 'url' => $value->link->url],
            null !== $value->list => array_map(static fn (WebsiteListEntry $entry): array => self::valuesOf($entry->values), $value->list),
            default => $value->text ?? $value->choice ?? $value->number,
        };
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
            FieldKind::Choice => new WebsiteFieldValue($field->name, choice: $values->choice($field->name)),
            FieldKind::Image => new WebsiteFieldValue($field->name, image: self::imageValue($values->image($field->name))),
            FieldKind::Link => new WebsiteFieldValue($field->name, link: self::linkValue($values->link($field->name))),
            FieldKind::List => new WebsiteFieldValue($field->name, list: array_map(
                static fn (BlockValues $entry): WebsiteListEntry => new WebsiteListEntry(self::values($field->fields ?? [], $entry)),
                $values->entries($field->name),
            )),
            FieldKind::Number => new WebsiteFieldValue($field->name, number: $values->number($field->name) ?? $field->default),
        };
    }

    private static function imageValue(ImageValue $image): WebsiteImageValue
    {
        return new WebsiteImageValue($image->id, $image->alt, $image->isDecorative);
    }

    private static function linkValue(LinkValue $link): WebsiteLinkValue
    {
        return new WebsiteLinkValue($link->label, $link->pageId, $link->url);
    }

    /**
     * @return 'choice'|'image'|'link'|'list'|'number'|'richText'|'text'
     */
    private static function kind(FieldKind $kind): string
    {
        return match ($kind) {
            FieldKind::Text => 'text',
            FieldKind::RichText => 'richText',
            FieldKind::Image => 'image',
            FieldKind::Choice => 'choice',
            FieldKind::Link => 'link',
            FieldKind::List => 'list',
            FieldKind::Number => 'number',
        };
    }
}
