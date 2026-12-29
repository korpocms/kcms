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
        return array_map(
            static fn (BlockDefinition $type): BlockDefinition => new BlockDefinition($type->type, $type->label, [...$type->fields, self::background()]),
            self::types(),
        );
    }

    /**
     * The definition of the type, or null if this release has none.
     */
    public function definition(string $type): ?BlockDefinition
    {
        return array_find($this->definitions(), static fn (BlockDefinition $definition): bool => $definition->type === $type);
    }

    /**
     * The types with the fields of their own.
     *
     * @return list<BlockDefinition>
     */
    private static function types(): array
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
            new BlockDefinition('core/features/v1', 'Merkmale', [
                new ChoiceField('layout', 'Darstellung', [
                    new ChoiceOption('icons', 'Symbole neben dem Text'),
                    new ChoiceOption('cards', 'Karten'),
                ]),
                new TextField('title', 'Überschrift'),
                new RichTextField('text', 'Text', maxLength: 2000),
                new ListField('features', 'Merkmale', 'Merkmal', [
                    new ChoiceField('icon', 'Symbol', self::icons()),
                    new TextField('title', 'Titel', isRequired: true),
                    new RichTextField('text', 'Text', maxLength: 2000),
                ], minEntries: 1, maxEntries: 12),
            ]),
            new BlockDefinition('core/checklist/v1', 'Liste mit Häkchen', [
                new TextField('title', 'Überschrift'),
                new RichTextField('text', 'Text', maxLength: 2000),
                new ListField('points', 'Punkte', 'Punkt', [
                    new TextField('point', 'Punkt', isRequired: true, maxLength: 300),
                ], minEntries: 1, maxEntries: 20),
                new LinkField('link', 'Schaltfläche'),
                new ImageField('image', 'Bild'),
            ]),
            new BlockDefinition('core/timeline/v1', 'Zeitleiste', [
                new TextField('title', 'Überschrift'),
                new ListField('entries', 'Ereignisse', 'Ereignis', [
                    new TextField('date', 'Datum oder Jahr', isRequired: true, maxLength: 50),
                    new TextField('title', 'Titel', isRequired: true),
                    new RichTextField('text', 'Text', maxLength: 2000),
                ], minEntries: 1, maxEntries: 30),
            ]),
            new BlockDefinition('core/statistics/v1', 'Zahlen', [
                new TextField('title', 'Überschrift'),
                new ListField('statistics', 'Zahlen', 'Zahl', [
                    new TextField('number', 'Zahl, auch mit Text wie „über 300“', isRequired: true, maxLength: 20),
                    new TextField('label', 'Was die Zahl angibt', isRequired: true, maxLength: 100),
                ], minEntries: 1, maxEntries: 8),
            ]),
            new BlockDefinition('core/quotes/v1', 'Zitate', [
                new TextField('title', 'Überschrift'),
                new ListField('quotes', 'Zitate', 'Zitat', [
                    new RichTextField('quote', 'Zitat ohne Anführungszeichen', isRequired: true, maxLength: 1000),
                    new TextField('name', 'Name', isRequired: true, maxLength: 100),
                    new TextField('position', 'Zusatz zum Namen, zum Beispiel ein Amt', maxLength: 100),
                ], minEntries: 1, maxEntries: 12),
            ]),
            new BlockDefinition('core/faq/v1', 'Häufige Fragen', [
                new TextField('title', 'Überschrift'),
                new ListField('entries', 'Fragen', 'Frage', [
                    new TextField('question', 'Frage', isRequired: true),
                    new RichTextField('answer', 'Antwort', isRequired: true, maxLength: 5000),
                ], minEntries: 1, maxEntries: 30),
                new ImageField('image', 'Bild'),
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
     * What every block lies on. BandTone gives each option its colour;
     * a block stored before the field existed is automatic.
     */
    private static function background(): ChoiceField
    {
        return new ChoiceField('background', 'Hintergrund', [
            new ChoiceOption('automatic', 'Automatisch'),
            new ChoiceOption('light', 'Hell'),
            new ChoiceOption('tinted', 'Getönt'),
            new ChoiceOption('primary', 'Vereinsfarbe'),
        ]);
    }

    /**
     * The icons an author chooses among, named by what they show. Their
     * drawings are in icon.latte, which frontend/scripts/block-icons.ts
     * generates.
     *
     * @return non-empty-list<ChoiceOption>
     */
    private static function icons(): array
    {
        return [
            new ChoiceOption('home', 'Haus'),
            new ChoiceOption('bed', 'Bett'),
            new ChoiceOption('tree', 'Baum'),
            new ChoiceOption('cutlery', 'Besteck'),
            new ChoiceOption('beer', 'Bierkrug'),
            new ChoiceOption('cake', 'Torte'),
            new ChoiceOption('music', 'Musiknoten'),
            new ChoiceOption('people', 'Personen'),
            new ChoiceOption('handshake', 'Handschlag'),
            new ChoiceOption('heart', 'Herz'),
            new ChoiceOption('graduationCap', 'Doktorhut'),
            new ChoiceOption('book', 'Buch'),
            new ChoiceOption('briefcase', 'Aktentasche'),
            new ChoiceOption('globe', 'Weltkugel'),
            new ChoiceOption('mapPin', 'Stecknadel'),
            new ChoiceOption('calendar', 'Kalender'),
            new ChoiceOption('swords', 'Gekreuzte Klingen'),
            new ChoiceOption('trophy', 'Pokal'),
            new ChoiceOption('star', 'Stern'),
        ];
    }
}
