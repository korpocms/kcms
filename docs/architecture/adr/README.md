# CMS Architecture Decision Records

This directory contains the proposed ADR set for the CMS project.

All numbered ADRs are **Proposed** drafts based on the initial
architecture discussion. They are not yet accepted decisions. Review
each document, resolve its open questions, and update its status when
the decision is approved.

Use `000_template.md` for future ADRs. Create a new ADR rather than
silently rewriting an accepted decision; mark the old ADR as superseded
and link to its replacement.

## ADR index

-   [001_application_architecture.md](./001_application_architecture.md)
    --- Application Architecture
-   [002_frontend_technology_stack.md](./002_frontend_technology_stack.md)
    --- Frontend Technology Stack
-   [003_backend_technology_stack.md](./003_backend_technology_stack.md)
    --- Backend Technology Stack
-   [004_api_and_backend_for_frontend.md](./004_api_and_backend_for_frontend.md)
    --- API and Backend for Frontend
-   [005_shared_hosting_deployment_architecture.md](./005_shared_hosting_deployment_architecture.md)
    --- Shared Hosting Deployment Architecture
-   [006_database_abstraction_and_orm.md](./006_database_abstraction_and_orm.md)
    --- Database Abstraction and ORM
-   [007_database_schema_and_migrations.md](./007_database_schema_and_migrations.md)
    --- Database Schema and Migrations
-   [008_plugin_database_ownership.md](./008_plugin_database_ownership.md)
    --- Plugin Database Ownership
-   [009_plugin_architecture.md](./009_plugin_architecture.md) ---
    Plugin Architecture
-   [010_plugin_package_structure.md](./010_plugin_package_structure.md)
    --- Plugin Package Structure
-   [011_plugin_backend_extension_api.md](./011_plugin_backend_extension_api.md)
    --- Plugin Backend Extension API
-   [012_plugin_frontend_extension_api.md](./012_plugin_frontend_extension_api.md)
    --- Plugin Frontend Extension API
-   [013_plugin_lifecycle_and_dependencies.md](./013_plugin_lifecycle_and_dependencies.md)
    --- Plugin Lifecycle and Dependencies
-   [014_package_management_architecture.md](./014_package_management_architecture.md)
    --- Package Management Architecture
-   [015_update_repository_architecture.md](./015_update_repository_architecture.md)
    --- Update Repository Architecture
-   [016_package_integrity_and_signature_verification.md](./016_package_integrity_and_signature_verification.md)
    --- Package Integrity and Signature Verification
-   [017_application_update_and_rollback_strategy.md](./017_application_update_and_rollback_strategy.md)
    --- Application Update and Rollback Strategy
-   [018_automated_update_and_plugin_migrations.md](./018_automated_update_and_plugin_migrations.md)
    --- Automated Update and Plugin Migrations
-   [019_persistent_installation_storage.md](./019_persistent_installation_storage.md)
    --- Persistent Installation Storage
-   [020_backup_and_restore_strategy.md](./020_backup_and_restore_strategy.md)
    --- Backup and Restore Strategy
-   [021_public_page_rendering_and_seo.md](./021_public_page_rendering_and_seo.md)
    --- Public Page Rendering and SEO
-   [022_page_content_and_revision_lifecycle.md](./022_page_content_and_revision_lifecycle.md)
    --- Page Content and Revision Lifecycle
-   [023_block_type_and_plugin_extension_contract.md](./023_block_type_and_plugin_extension_contract.md)
    --- Block Type and Plugin Extension Contract
-   [024_no_loopback_requests.md](./024_no_loopback_requests.md)
    --- No Loopback Requests
-   [025_installation_process.md](./025_installation_process.md) ---
    Installation Process
-   [026_source_layout.md](./026_source_layout.md) --- Source Layout and
    Dependency Allow-List
-   [027_identity_and_permissions.md](./027_identity_and_permissions.md)
    --- Identity and Permissions
-   [028_server_side_rendering.md](./028_server_side_rendering.md) ---
    Server-Side Rendering
-   [029_spec_first_api.md](./029_spec_first_api.md) --- Spec-First API
    with OpenAPI
-   [030_session_and_login.md](./030_session_and_login.md) --- Accounts,
    Login, and Sessions
-   [031_mail.md](./031_mail.md) --- Mail
-   [032_rpc_api_conventions.md](./032_rpc_api_conventions.md) --- RPC
    API Conventions
-   [033_scheduled_work.md](./033_scheduled_work.md) --- Scheduled Work
-   [034_design_system.md](./034_design_system.md) --- Design System
-   [035_logging.md](./035_logging.md) --- Logging
-   [036_groups_and_object_access.md](./036_groups_and_object_access.md)
    --- Groups and Access to Objects
-   [037_typed_failures_instead_of_exceptions.md](./037_typed_failures_instead_of_exceptions.md)
    --- Typed Failures Instead of Exceptions
-   [038_events_and_calendar_feeds.md](./038_events_and_calendar_feeds.md)
    --- Events and Calendar Feeds
-   [039_hidden_records_answer_as_missing.md](./039_hidden_records_answer_as_missing.md)
    --- Hidden Records Answer as Missing
-   [040_file_sharing_and_directory_access.md](./040_file_sharing_and_directory_access.md)
    --- File Sharing and Directory Access
-   [041_content_delivery_entry.md](./041_content_delivery_entry.md)
    --- Content Delivery Entry
-   [042_search_query_language.md](./042_search_query_language.md)
    --- Search Query Language
-   [043_search_across_features.md](./043_search_across_features.md)
    --- Search Across Features
-   [044_text_matching_on_shared_hosting.md](./044_text_matching_on_shared_hosting.md)
    --- Text Matching on Shared Hosting
-   [045_performance_measurement.md](./045_performance_measurement.md)
    --- Performance Measurement
-   [046_contacts_sync.md](./046_contacts_sync.md)
    --- Contacts and Calendar Sync
-   [047_default_permissions.md](./047_default_permissions.md)
    --- Default Permissions
-   [048_photos.md](./048_photos.md) --- Photos
-   [049_filter_tags_in_search_fields.md](./049_filter_tags_in_search_fields.md)
    --- Filter Tags in Search Fields
-   [050_in_app_navigation.md](./050_in_app_navigation.md)
    --- In-App Navigation for Links
-   [051_client_side_request_queue.md](./051_client_side_request_queue.md)
    --- Client-Side Request Queue
-   [052_files_over_webdav.md](./052_files_over_webdav.md)
    --- Files over WebDAV
