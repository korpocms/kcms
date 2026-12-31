import type { ReactElement } from "react";
import { createNetwork } from "../../core/network/public-api/network";
import { createReadCache } from "../../core/query/public-api/read-cache";
import { localPreference } from "../../core/storage/public-api/local-preference";
import { browserKeepsSecureCookies } from "../../core/storage/public-api/secure-cookies";
import { AccessPermission } from "../../features/access/domain/public-api/access-permission";
import { createAccessFacade } from "../../features/access/domain/public-api/access-facade";
import { createActivityFacade } from "../../features/activity/domain/public-api/activity-facade";
import { ActivityPermission } from "../../features/activity/domain/public-api/activity-permission";
import { ActivityFacadeProvider } from "../../features/activity/presentation/entry/activity-facade-context";
import { AccessFacadeProvider } from "../../features/access/presentation/entry/access-facade-context";
import { currentSession } from "../../features/access/presentation/entry/session-queries";
import { createAffiliationsFacade } from "../../features/affiliations/domain/public-api/affiliations-facade";
import { AffiliationsPermission } from "../../features/affiliations/domain/public-api/affiliations-permission";
import { AffiliationsFacadeProvider } from "../../features/affiliations/presentation/entry/affiliations-facade-context";
import { createAssociationFacade } from "../../features/association/domain/public-api/association-facade";
import { AssociationPermission } from "../../features/association/domain/public-api/association-permission";
import { AssociationFacadeProvider } from "../../features/association/presentation/entry/association-facade-context";
import { createCircularsFacade } from "../../features/circulars/domain/public-api/circulars-facade";
import { CircularsPermission } from "../../features/circulars/domain/public-api/circulars-permission";
import { CircularsFacadeProvider } from "../../features/circulars/presentation/entry/circulars-facade-context";
import { createDistributionListsFacade } from "../../features/distribution-lists/domain/public-api/distribution-lists-facade";
import { DistributionListsPermission } from "../../features/distribution-lists/domain/public-api/distribution-lists-permission";
import { DistributionListsFacadeProvider } from "../../features/distribution-lists/presentation/entry/distribution-lists-facade-context";
import { createEventsFacade } from "../../features/events/domain/public-api/events-facade";
import { EventsPermission } from "../../features/events/domain/public-api/events-permission";
import { EventsFacadeProvider } from "../../features/events/presentation/entry/events-facade-context";
import { createChargierenFacade } from "../../features/chargieren/domain/public-api/chargieren-facade";
import { ChargierenPermission } from "../../features/chargieren/domain/public-api/chargieren-permission";
import { ChargierenFacadeProvider } from "../../features/chargieren/presentation/entry/chargieren-facade-context";
import { createOrganizationsFacade } from "../../features/organizations/domain/public-api/organizations-facade";
import { OrganizationsPermission } from "../../features/organizations/domain/public-api/organizations-permission";
import { OrganizationsFacadeProvider } from "../../features/organizations/presentation/entry/organizations-facade-context";
import { createFilesFacade } from "../../features/files/domain/public-api/files-facade";
import { FilesPermission } from "../../features/files/domain/public-api/files-permission";
import { FilesFacadeProvider } from "../../features/files/presentation/entry/files-facade-context";
import { createWebsiteFacade } from "../../features/website/domain/public-api/website-facade";
import { WebsitePermission } from "../../features/website/domain/public-api/website-permission";
import { WebsiteFacadeProvider } from "../../features/website/presentation/entry/website-facade-context";
import { createPhotosFacade } from "../../features/photos/domain/public-api/photos-facade";
import { PhotosPermission } from "../../features/photos/domain/public-api/photos-permission";
import { PhotosFacadeProvider } from "../../features/photos/presentation/entry/photos-facade-context";
import { createInstallationFacade } from "../../features/installation/domain/public-api/installation-facade";
import { InstallationFacadeProvider } from "../../features/installation/presentation/entry/installation-facade-context";
import { setupFinished } from "../../features/installation/presentation/entry/setup-queries";
import { createBierfamilieFacade } from "../../features/bierfamilie/domain/public-api/bierfamilie-facade";
import { BierfamilieFacadeProvider } from "../../features/bierfamilie/presentation/entry/bierfamilie-facade-context";
import { createBirthdaysFacade } from "../../features/birthdays/domain/public-api/birthdays-facade";
import { BirthdaysFacadeProvider } from "../../features/birthdays/presentation/entry/birthdays-facade-context";
import { createKartellverbandFacade } from "../../features/kartellverband/domain/public-api/kartellverband-facade";
import { KartellverbandFacadeProvider } from "../../features/kartellverband/presentation/entry/kartellverband-facade-context";
import { createMembersFacade } from "../../features/members/domain/public-api/members-facade";
import { MembersFacadeProvider } from "../../features/members/presentation/entry/members-facade-context";
import { MembersPermission } from "../../features/members/domain/public-api/members-permission";
import { createPackagesFacade } from "../../features/packages/domain/public-api/packages-facade";
import { PackagesPermission } from "../../features/packages/domain/public-api/packages-permission";
import { PackagesFacadeProvider } from "../../features/packages/presentation/entry/packages-facade-context";
import { RegistrationPermission } from "../../features/registration/domain/public-api/registration-permission";
import { createOmnisearchFacade } from "../../features/omnisearch/domain/public-api/omnisearch-facade";
import { OmnisearchFacadeProvider } from "../../features/omnisearch/presentation/entry/omnisearch-facade-context";
import { createNotfallkontakteFacade } from "../../features/notfallkontakte/domain/public-api/notfallkontakte-facade";
import { NotfallkontakteFacadeProvider } from "../../features/notfallkontakte/presentation/entry/notfallkontakte-facade-context";
import { createRegistrationFacade } from "../../features/registration/domain/public-api/registration-facade";
import { RegistrationFacadeProvider } from "../../features/registration/presentation/entry/registration-facade-context";
import { createSemestersFacade } from "../../features/semesters/domain/public-api/semesters-facade";
import { SemestersPermission } from "../../features/semesters/domain/public-api/semesters-permission";
import { SemestersFacadeProvider } from "../../features/semesters/presentation/entry/semesters-facade-context";
import { SystemPermission } from "../../features/system/domain/public-api/system-permission";
import { createSystemFacade } from "../../features/system/domain/public-api/system-facade";
import { SystemFacadeProvider } from "../../features/system/presentation/entry/system-facade-context";
import { App } from "../presentation/app";
import { createColorSchemeStore } from "../presentation/color-scheme";
import { createEventsFilterStore } from "../presentation/events-filter";
import { createAppRouter } from "../presentation/router";
import { createTransferNoticeStore } from "../presentation/transfer-notice";

/**
 * Builds the app: the API client, the feature facades, the query cache,
 * and the router, wired by hand (ADR 026).
 */
export function composeApp(): ReactElement {
  const network = createNetwork();
  const accessFacade = createAccessFacade(network.rpc);
  const installationFacade = createInstallationFacade(network.rpc);
  const membersFacade = createMembersFacade(network.rpc);
  const kartellverbandFacade = createKartellverbandFacade(network.rpc);
  const bierfamilieFacade = createBierfamilieFacade(network.rpc);
  const affiliationsFacade = createAffiliationsFacade(network.rpc);
  const notfallkontakteFacade = createNotfallkontakteFacade(network.rpc);
  const semestersFacade = createSemestersFacade(network.rpc);
  const registrationFacade = createRegistrationFacade(network.rpc);
  const birthdaysFacade = createBirthdaysFacade(network.rpc);
  const eventsFacade = createEventsFacade(network.rpc);
  const filesFacade = createFilesFacade(network.rpc);
  const chargierenFacade = createChargierenFacade(network.rpc);
  const organizationsFacade = createOrganizationsFacade(network.rpc);
  const websiteFacade = createWebsiteFacade(network.rpc);
  const photosFacade = createPhotosFacade(network.rpc);
  const systemFacade = createSystemFacade(network.rpc);
  const packagesFacade = createPackagesFacade(network.rpc);
  const associationFacade = createAssociationFacade(network.rpc);
  const activityFacade = createActivityFacade(network.rpc, network.files);
  const circularsFacade = createCircularsFacade(network.rpc);
  const distributionListsFacade = createDistributionListsFacade(network.rpc);
  const omnisearchFacade = createOmnisearchFacade(network.rpc);
  const colorScheme = createColorSchemeStore(localPreference("color-scheme"));
  const readCache = createReadCache();
  const router = createAppRouter({
    colorScheme,
    eventsFilter: createEventsFilterStore(localPreference("events-filter")),
    transferNotice: createTransferNoticeStore(network.transferNotice),
    cookies: browserKeepsSecureCookies() ? "kept" : "refused",
    setupFinished: () => setupFinished(readCache, installationFacade),
    currentUser: async () => {
      const session = await currentSession(readCache, accessFacade);
      network.setParallelRequests(session.parallelRequests);
      return session.user === null
        ? null
        : {
            displayName: session.user.displayName,
            timeZone: session.timeZone,
            seesMembers: session.permissions.includes(MembersPermission.View),
            managesMembers: session.permissions.includes(
              MembersPermission.AllManage,
            ),
            editsMembers: [
              MembersPermission.Create,
              MembersPermission.ManageStatusChanges,
            ].some((permission) => session.permissions.includes(permission)),
            managesSemesters: [
              SemestersPermission.Manage,
              SemestersPermission.Discharge,
            ].some((permission) => session.permissions.includes(permission)),
            managesUsers: session.permissions.includes(
              AccessPermission.ManageUsers,
            ),
            managesRegistrations: session.permissions.includes(
              RegistrationPermission.Manage,
            ),
            managesGroupPermissions: session.permissions.includes(
              AccessPermission.ManageGroupPermissions,
            ),
            administersUsers: session.permissions.includes(
              AccessPermission.AdministerUsers,
            ),
            managesEvents: session.permissions.includes(
              EventsPermission.Manage,
            ),
            readsTechnicalLog: session.permissions.includes(
              ActivityPermission.ReadLog,
            ),
            readsHealth: session.permissions.includes(
              SystemPermission.ReadHealth,
            ),
            managesHealth: session.permissions.includes(
              SystemPermission.ManageHealth,
            ),
            managesUpdates: session.permissions.includes(
              PackagesPermission.ManageUpdates,
            ),
            sendsCirculars: session.permissions.includes(
              CircularsPermission.Send,
            ),
            seesDistributionLists: session.permissions.includes(
              DistributionListsPermission.View,
            ),
            managesDistributionLists: session.permissions.includes(
              DistributionListsPermission.Manage,
            ),
            managesDistributionListMembers: session.permissions.includes(
              DistributionListsPermission.MembersManage,
            ),
            syncsContacts: session.permissions.includes(
              MembersPermission.SyncContacts,
            ),
            managesFiles: session.permissions.includes(FilesPermission.Manage),
            mountsFiles: session.permissions.includes(FilesPermission.Mount),
            seesPhotos: session.permissions.includes(PhotosPermission.View),
            seesChargieren: session.permissions.includes(
              ChargierenPermission.View,
            ),
            managesChargieren: session.permissions.includes(
              ChargierenPermission.Manage,
            ),
            seesOrganizations: session.permissions.includes(
              OrganizationsPermission.View,
            ),
            seesAffiliations: session.permissions.includes(
              AffiliationsPermission.OwnView,
            ),
            seesAllAffiliations: session.permissions.includes(
              AffiliationsPermission.AllView,
            ),
            managesOrganizations: session.permissions.includes(
              OrganizationsPermission.Manage,
            ),
            editsPages: session.permissions.includes(WebsitePermission.Edit),
            publishesPages: session.permissions.includes(
              WebsitePermission.Publish,
            ),
            managesPhotos: session.permissions.includes(
              PhotosPermission.AllManage,
            ),
            configures: {
              association: session.permissions.includes(
                AssociationPermission.ManageSettings,
              ),
              semesters: session.permissions.includes(
                SemestersPermission.Manage,
              ),
              mail: session.permissions.includes(SystemPermission.ManageMail),
              files: session.permissions.includes(FilesPermission.Manage),
            },
            issuesPasswordLinks: session.permissions.includes(
              AccessPermission.PasswordLinksIssue,
            ),
          };
    },
    signOut: async () => {
      try {
        await accessFacade.logout();
      } finally {
        // Forget the session and every answer loaded for the user.
        readCache.clear();
        await router.navigate({ to: "/login" });
      }
    },
  });
  return (
    <InstallationFacadeProvider facade={installationFacade}>
      <AccessFacadeProvider facade={accessFacade}>
        <MembersFacadeProvider facade={membersFacade}>
          <KartellverbandFacadeProvider facade={kartellverbandFacade}>
            <SemestersFacadeProvider facade={semestersFacade}>
              <RegistrationFacadeProvider facade={registrationFacade}>
                <EventsFacadeProvider facade={eventsFacade}>
                  <FilesFacadeProvider facade={filesFacade}>
                    <PhotosFacadeProvider facade={photosFacade}>
                      <BierfamilieFacadeProvider facade={bierfamilieFacade}>
                        <NotfallkontakteFacadeProvider
                          facade={notfallkontakteFacade}
                        >
                          <BirthdaysFacadeProvider facade={birthdaysFacade}>
                            <SystemFacadeProvider facade={systemFacade}>
                              <PackagesFacadeProvider facade={packagesFacade}>
                                <AssociationFacadeProvider
                                  facade={associationFacade}
                                >
                                  <ActivityFacadeProvider
                                    facade={activityFacade}
                                  >
                                    <CircularsFacadeProvider
                                      facade={circularsFacade}
                                    >
                                      <OmnisearchFacadeProvider
                                        facade={omnisearchFacade}
                                      >
                                        <WebsiteFacadeProvider
                                          facade={websiteFacade}
                                        >
                                          <OrganizationsFacadeProvider
                                            facade={organizationsFacade}
                                          >
                                            <ChargierenFacadeProvider
                                              facade={chargierenFacade}
                                            >
                                              <AffiliationsFacadeProvider
                                                facade={affiliationsFacade}
                                              >
                                                <DistributionListsFacadeProvider
                                                  facade={
                                                    distributionListsFacade
                                                  }
                                                >
                                                  <App
                                                    router={router}
                                                    readCache={readCache}
                                                    colorScheme={colorScheme}
                                                  />
                                                </DistributionListsFacadeProvider>
                                              </AffiliationsFacadeProvider>
                                            </ChargierenFacadeProvider>
                                          </OrganizationsFacadeProvider>
                                        </WebsiteFacadeProvider>
                                      </OmnisearchFacadeProvider>
                                    </CircularsFacadeProvider>
                                  </ActivityFacadeProvider>
                                </AssociationFacadeProvider>
                              </PackagesFacadeProvider>
                            </SystemFacadeProvider>
                          </BirthdaysFacadeProvider>
                        </NotfallkontakteFacadeProvider>
                      </BierfamilieFacadeProvider>
                    </PhotosFacadeProvider>
                  </FilesFacadeProvider>
                </EventsFacadeProvider>
              </RegistrationFacadeProvider>
            </SemestersFacadeProvider>
          </KartellverbandFacadeProvider>
        </MembersFacadeProvider>
      </AccessFacadeProvider>
    </InstallationFacadeProvider>
  );
}
