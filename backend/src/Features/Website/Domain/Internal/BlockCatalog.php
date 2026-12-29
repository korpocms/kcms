<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Features\Website\Domain\Model\BlockDefinition;
use Kcms\Features\Website\Domain\Model\ChoiceField;
use Kcms\Features\Website\Domain\Model\ChoiceOption;
use Kcms\Features\Website\Domain\Model\ImageField;
use Kcms\Features\Website\Domain\Model\LinkField;
use Kcms\Features\Website\Domain\Model\ListField;
use Kcms\Features\Website\Domain\Model\NumberField;
use Kcms\Features\Website\Domain\Model\RichTextField;
use Kcms\Features\Website\Domain\Model\TextField;

/**
 * The block types that authors can place on a page (ADR 023). Each also
 * has a view in Presentation/Html, chosen by BlockViews.
 */
final readonly class BlockCatalog
{
    /**
     * @return list<BlockDefinition> in the order the editor offers them
     */
    public function definitions(): array
    {
        return [
            new BlockDefinition('core/text/v1', 'Text', [
                new TextField('title', 'Überschrift'),
                new RichTextField('text', 'Text', isRequired: true),
            ]),
            new BlockDefinition('core/hero/v1', 'Aufmacher', [
                new ChoiceField('layout', 'Anordnung', [
                    new ChoiceOption('centered', 'Zentriert'),
                    new ChoiceOption('imageBelow', 'Bild darunter'),
                    new ChoiceOption('imageRight', 'Bild rechts'),
                ]),
                new TextField('title', 'Überschrift', isRequired: true),
                new RichTextField('text', 'Text', maxLength: 2000),
                new LinkField('primaryLink', 'Erste Schaltfläche'),
                new LinkField('secondaryLink', 'Zweite Schaltfläche'),
                new ImageField('image', 'Bild'),
            ]),
            new BlockDefinition('core/image-text/v1', 'Bild mit Text', [
                new ChoiceField('layout', 'Anordnung', [
                    new ChoiceOption('imageLeft', 'Bild links'),
                    new ChoiceOption('imageRight', 'Bild rechts'),
                ]),
                new ImageField('image', 'Bild', isRequired: true),
                new TextField('title', 'Überschrift'),
                new RichTextField('text', 'Text', isRequired: true),
            ]),
            new BlockDefinition('core/gallery/v1', 'Galerie', [
                new TextField('title', 'Überschrift'),
                new ListField('images', 'Bilder', 'Bild', [
                    new ImageField('image', 'Bild', isRequired: true),
                ], minEntries: 1, maxEntries: 30),
            ]),
            new BlockDefinition('core/image-cards/v1', 'Bildkarten', [
                new TextField('title', 'Überschrift'),
                new ListField('cards', 'Karten', 'Karte', [
                    new ImageField('image', 'Bild', isRequired: true),
                    new TextField('title', 'Titel', isRequired: true),
                    new RichTextField('text', 'Text', maxLength: 2000),
                ], minEntries: 1, maxEntries: 12),
            ]),
            new BlockDefinition('core/events/v1', 'Nächste Veranstaltungen', [
                new TextField('title', 'Überschrift'),
                new RichTextField('text', 'Text'),
                new NumberField('count', 'Anzahl der Termine', minimum: 1, maximum: 20, default: 5),
            ]),
            new BlockDefinition(ContactForm::BLOCK_TYPE, 'Kontaktformular', [
                new TextField('title', 'Überschrift'),
                new RichTextField('text', 'Text'),
                new RichTextField('privacy', 'Datenschutzhinweis'),
            ]),
        ];
    }

    /**
     * The definition of the type, or null if this release has none.
     */
    public function definition(string $type): ?BlockDefinition
    {
        return array_find($this->definitions(), static fn (BlockDefinition $definition): bool => $definition->type === $type);
    }
}
