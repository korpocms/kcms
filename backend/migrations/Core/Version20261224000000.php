<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * The data of a member's profile page (PRD 005): nickname, birth, Vita in
 * Markdown, own e-mail and phone numbers, a photo, and up to four
 * addresses in fixed column groups. Each address is split into the parts
 * that geocoders such as Photon, OpenCage, Mapbox, and Google return.
 */
final class Version20261224000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add the profile data to members';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE members_member
            ADD nickname VARCHAR(100) DEFAULT NULL,
            ADD birth_date DATE DEFAULT NULL,
            ADD birth_place VARCHAR(100) DEFAULT NULL,
            ADD vita TEXT DEFAULT NULL,
            ADD email VARCHAR(254) DEFAULT NULL,
            ADD mobile VARCHAR(50) DEFAULT NULL,
            ADD phone VARCHAR(50) DEFAULT NULL,
            ADD photo_type VARCHAR(20) DEFAULT NULL,
            ADD address1_label VARCHAR(100) DEFAULT NULL, ADD address1_supplement VARCHAR(200) DEFAULT NULL, ADD address1_street VARCHAR(200) DEFAULT NULL, ADD address1_house_number VARCHAR(20) DEFAULT NULL, ADD address1_postcode VARCHAR(20) DEFAULT NULL, ADD address1_city VARCHAR(100) DEFAULT NULL, ADD address1_region VARCHAR(100) DEFAULT NULL, ADD address1_country_code CHAR(2) DEFAULT NULL, ADD address1_latitude DECIMAL(9,6) DEFAULT NULL, ADD address1_longitude DECIMAL(9,6) DEFAULT NULL, ADD address2_label VARCHAR(100) DEFAULT NULL, ADD address2_supplement VARCHAR(200) DEFAULT NULL, ADD address2_street VARCHAR(200) DEFAULT NULL, ADD address2_house_number VARCHAR(20) DEFAULT NULL, ADD address2_postcode VARCHAR(20) DEFAULT NULL, ADD address2_city VARCHAR(100) DEFAULT NULL, ADD address2_region VARCHAR(100) DEFAULT NULL, ADD address2_country_code CHAR(2) DEFAULT NULL, ADD address2_latitude DECIMAL(9,6) DEFAULT NULL, ADD address2_longitude DECIMAL(9,6) DEFAULT NULL, ADD address3_label VARCHAR(100) DEFAULT NULL, ADD address3_supplement VARCHAR(200) DEFAULT NULL, ADD address3_street VARCHAR(200) DEFAULT NULL, ADD address3_house_number VARCHAR(20) DEFAULT NULL, ADD address3_postcode VARCHAR(20) DEFAULT NULL, ADD address3_city VARCHAR(100) DEFAULT NULL, ADD address3_region VARCHAR(100) DEFAULT NULL, ADD address3_country_code CHAR(2) DEFAULT NULL, ADD address3_latitude DECIMAL(9,6) DEFAULT NULL, ADD address3_longitude DECIMAL(9,6) DEFAULT NULL, ADD address4_label VARCHAR(100) DEFAULT NULL, ADD address4_supplement VARCHAR(200) DEFAULT NULL, ADD address4_street VARCHAR(200) DEFAULT NULL, ADD address4_house_number VARCHAR(20) DEFAULT NULL, ADD address4_postcode VARCHAR(20) DEFAULT NULL, ADD address4_city VARCHAR(100) DEFAULT NULL, ADD address4_region VARCHAR(100) DEFAULT NULL, ADD address4_country_code CHAR(2) DEFAULT NULL, ADD address4_latitude DECIMAL(9,6) DEFAULT NULL, ADD address4_longitude DECIMAL(9,6) DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE members_member DROP nickname, DROP birth_date, DROP birth_place, DROP vita, DROP email, DROP mobile, DROP phone, DROP photo_type, DROP address1_label, DROP address1_supplement, DROP address1_street, DROP address1_house_number, DROP address1_postcode, DROP address1_city, DROP address1_region, DROP address1_country_code, DROP address1_latitude, DROP address1_longitude, DROP address2_label, DROP address2_supplement, DROP address2_street, DROP address2_house_number, DROP address2_postcode, DROP address2_city, DROP address2_region, DROP address2_country_code, DROP address2_latitude, DROP address2_longitude, DROP address3_label, DROP address3_supplement, DROP address3_street, DROP address3_house_number, DROP address3_postcode, DROP address3_city, DROP address3_region, DROP address3_country_code, DROP address3_latitude, DROP address3_longitude, DROP address4_label, DROP address4_supplement, DROP address4_street, DROP address4_house_number, DROP address4_postcode, DROP address4_city, DROP address4_region, DROP address4_country_code, DROP address4_latitude, DROP address4_longitude');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
