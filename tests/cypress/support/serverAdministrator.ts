import { createUser, deleteUser, grantRoles, jfaker } from '@jahia/cypress'

export type TestUser = { username: string; password: string }

/** A new user name and password, unique to the run. */
export const newTestUser = (): TestUser => ({
    username: jfaker.internet.username({ safe: true }),
    password: jfaker.internet.password(),
})

/**
 * Creates a user with the server role `server-administrator`, the least privileged role that opens
 * the Modules screen: the role `web-designer` holds `adminTemplates` but not `administrationAccess`.
 * The role also grants no access to jContent, so `siteRole` adds a role on the site that the test
 * opens in jContent.
 */
export const createServerAdministrator = (user: TestUser, site?: { siteKey: string; siteRole: string }) => {
    createUser(user.username, user.password)
    grantRoles('/', ['server-administrator'], user.username, 'USER')
    if (site) {
        grantRoles(`/sites/${site.siteKey}`, [site.siteRole], user.username, 'USER')
    }
}

export const deleteServerAdministrator = (user: TestUser) => deleteUser(user.username)
