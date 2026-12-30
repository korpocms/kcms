<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the tables of the Organizations feature (PRD 015) and the
 * palette a new installation starts with.
 *
 * A colour's drawing is a CSS colour in the form #RRGGBB, or NULL while
 * none is set; an alias is a further name the import recognizes it by.
 * An organization's founding date may lack its day, or its day and month.
 * Its colours are two to four stripes, by position from the top, with an
 * optional Grund and Perkussion; an organization without stripes has no
 * colours. import_source and import_key name the entry of the file it was
 * imported from, so a later import of the same file updates it.
 */
final class Version20261230100000 extends AbstractMigration
{
    private const string OPTIONS = 'DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB';

    /** The shipped palette: name, adjective, whether the adjective takes no ending, drawing colour. */
    private const array PALETTE = [
        ['Weiß', 'weiß', false, '#FFFFFF'],
        ['Schwarz', 'schwarz', false, '#1C1B1F'],
        ['Rot', 'rot', false, '#C8102E'],
        ['Weinrot', 'weinrot', false, '#7B1E2B'],
        ['Blau', 'blau', false, '#1F4E9C'],
        ['Hellblau', 'hellblau', false, '#6CA6DC'],
        ['Dunkelblau', 'dunkelblau', false, '#1B2A55'],
        ['Kornblumenblau', 'kornblumenblau', false, '#6495ED'],
        ['Grün', 'grün', false, '#1E7B34'],
        ['Dunkelgrün', 'dunkelgrün', false, '#144D2A'],
        ['Hellgrün', 'hellgrün', false, '#7CC24A'],
        ['Gold', 'golden', false, '#D4A72C'],
        ['Gelb', 'gelb', false, '#F2D21B'],
        ['Silber', 'silbern', false, '#C0C4CA'],
        ['Orange', 'orange', true, '#EF7D00'],
        ['Rosa', 'rosa', true, '#F4A6C0'],
        ['Lila', 'lila', true, '#8E5BB5'],
        ['Violett', 'violett', false, '#5B2A86'],
        ['Braun', 'braun', false, '#7A4A22'],
        ['Grau', 'grau', false, '#8A8A8A'],
        ['Lachsrot', 'lachsrot', false, '#E9967A'],
    ];

    /** Further names of colours of the palette, as files spell them, with the colour's place in PALETTE. */
    private const array ALIASES = [
        'weiss' => 0,
        'gruen' => 8,
        'dunkelgruen' => 9,
        'hellgruen' => 10,
        'golden' => 11,
        'silbern' => 13,
    ];

    public function getDescription(): string
    {
        return 'Create the Organizations tables';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE organizations_colour (
            id CHAR(36) NOT NULL,
            name VARCHAR(60) NOT NULL,
            adjective VARCHAR(60) NOT NULL,
            invariable TINYINT(1) NOT NULL,
            drawing CHAR(7) DEFAULT NULL,
            PRIMARY KEY (id),
            UNIQUE INDEX organizations_colour_name (name)
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE organizations_colour_alias (
            alias VARCHAR(60) NOT NULL,
            colour_id CHAR(36) NOT NULL,
            PRIMARY KEY (alias),
            INDEX organizations_colour_alias_colour (colour_id),
            CONSTRAINT organizations_colour_alias_colour FOREIGN KEY (colour_id) REFERENCES organizations_colour (id) ON DELETE CASCADE
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE organizations_organization (
            id CHAR(36) NOT NULL,
            slug VARCHAR(200) NOT NULL,
            name VARCHAR(150) NOT NULL,
            abbreviation VARCHAR(30) DEFAULT NULL,
            type VARCHAR(40) DEFAULT NULL,
            umbrella VARCHAR(40) DEFAULT NULL,
            umbrella_number VARCHAR(20) DEFAULT NULL,
            city VARCHAR(100) NOT NULL,
            address_extra VARCHAR(150) DEFAULT NULL,
            street VARCHAR(150) DEFAULT NULL,
            postal_code VARCHAR(10) DEFAULT NULL,
            locality VARCHAR(100) DEFAULT NULL,
            phone VARCHAR(40) DEFAULT NULL,
            email VARCHAR(150) DEFAULT NULL,
            website VARCHAR(255) DEFAULT NULL,
            founded_year SMALLINT DEFAULT NULL,
            founded_month TINYINT DEFAULT NULL,
            founded_day TINYINT DEFAULT NULL,
            motto VARCHAR(255) DEFAULT NULL,
            colour_verse TEXT DEFAULT NULL,
            anthem TEXT DEFAULT NULL,
            fox_verse TEXT DEFAULT NULL,
            status VARCHAR(12) NOT NULL,
            mother_id CHAR(36) DEFAULT NULL,
            merged_into_id CHAR(36) DEFAULT NULL,
            ground_id CHAR(36) DEFAULT NULL,
            percussion_top_id CHAR(36) DEFAULT NULL,
            percussion_bottom_id CHAR(36) DEFAULT NULL,
            import_source VARCHAR(100) DEFAULT NULL,
            import_key VARCHAR(100) DEFAULT NULL,
            PRIMARY KEY (id),
            UNIQUE INDEX organizations_organization_slug (slug),
            UNIQUE INDEX organizations_organization_import (import_source, import_key),
            INDEX organizations_organization_name (name),
            INDEX organizations_organization_mother (mother_id),
            INDEX organizations_organization_merged_into (merged_into_id),
            INDEX organizations_organization_ground (ground_id),
            INDEX organizations_organization_percussion_top (percussion_top_id),
            INDEX organizations_organization_percussion_bottom (percussion_bottom_id),
            CONSTRAINT organizations_organization_mother FOREIGN KEY (mother_id) REFERENCES organizations_organization (id) ON DELETE RESTRICT,
            CONSTRAINT organizations_organization_merged_into FOREIGN KEY (merged_into_id) REFERENCES organizations_organization (id) ON DELETE RESTRICT,
            CONSTRAINT organizations_organization_ground FOREIGN KEY (ground_id) REFERENCES organizations_colour (id) ON DELETE RESTRICT,
            CONSTRAINT organizations_organization_percussion_top FOREIGN KEY (percussion_top_id) REFERENCES organizations_colour (id) ON DELETE RESTRICT,
            CONSTRAINT organizations_organization_percussion_bottom FOREIGN KEY (percussion_bottom_id) REFERENCES organizations_colour (id) ON DELETE RESTRICT,
            CONSTRAINT organizations_organization_status CHECK (status IN (\'active\', \'suspended\', \'dissolved\', \'merged\'))
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE organizations_stripe (
            organization_id CHAR(36) NOT NULL,
            position TINYINT NOT NULL,
            colour_id CHAR(36) NOT NULL,
            PRIMARY KEY (organization_id, position),
            INDEX organizations_stripe_colour (colour_id),
            CONSTRAINT organizations_stripe_organization FOREIGN KEY (organization_id) REFERENCES organizations_organization (id) ON DELETE CASCADE,
            CONSTRAINT organizations_stripe_colour FOREIGN KEY (colour_id) REFERENCES organizations_colour (id) ON DELETE RESTRICT
        ) '.self::OPTIONS);
        foreach (self::PALETTE as $index => [$name, $adjective, $invariable, $drawing]) {
            $this->addSql(
                'INSERT INTO organizations_colour (id, name, adjective, invariable, drawing) VALUES (?, ?, ?, ?, ?)',
                [self::colourId($index), $name, $adjective, $invariable ? 1 : 0, $drawing],
            );
        }
        foreach (self::ALIASES as $alias => $index) {
            $this->addSql('INSERT INTO organizations_colour_alias (alias, colour_id) VALUES (?, ?)', [$alias, self::colourId($index)]);
        }
    }

    public function down(Schema $schema): void
    {
        foreach (['organizations_stripe', 'organizations_organization', 'organizations_colour_alias', 'organizations_colour'] as $table) {
            $this->addSql('DROP TABLE '.$table);
        }
    }

    public function isTransactional(): bool
    {
        return false;
    }

    /** The fixed ID of the colour at the place in PALETTE. */
    private static function colourId(int $index): string
    {
        return sprintf('c0100000-0000-4000-8000-%012d', $index + 1);
    }
}
