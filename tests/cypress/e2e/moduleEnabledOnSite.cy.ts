import { addNode, context, createSite, deleteSite, jfaker } from '@jahia/cypress'
import { JContentPage } from '../page-object/JContentPage'
import { ManageModulesPage } from '../page-object/ManageModulesPage'
import { fixtureJar, removeFixtureModules, uniqueToken } from '../support/fixtureModules'
import { createServerAdministrator, deleteServerAdministrator, newTestUser } from '../support/serverAdministrator'

/**
 * The tests are the ordered steps of one journey: the second one disables the module that the first
 * one enabled. The import of sitepagemodule holds the page home/module-page, of a type of the module,
 * which renders a greeting of the module.
 */
describe('Pages of a module enabled on a site from the details of the module', () => {
    const siteKey = `moduleSitePages${uniqueToken()}`
    const admin = newTestUser()
    const module = { id: 'sitepagemodule', jar: 'sitepagemodule-1.0.0.jar' }
    const modulePage = { name: 'module-page', greeting: 'Greeting of sitepagemodule' }
    // A page of the site itself, which the pages tree lists before and after the module.
    const sitePageName = jfaker.internet.domainWord({ safe: true })

    before(() => {
        removeFixtureModules()
        deleteSite(siteKey)
        cy.installAndStartModule(fixtureJar(module.jar).replace('cypress/fixtures/', ''))
        createSite(siteKey, { templateSet: 'qa-templatesSet', serverName: 'localhost', locale: 'en' })
        addNode({
            parentPathOrId: `/sites/${siteKey}/home`,
            name: sitePageName,
            primaryNodeType: 'jnt:page',
            properties: [
                { name: 'j:templateName', type: 'STRING', value: 'simple' },
                { name: 'jcr:title', type: 'STRING', value: sitePageName, language: 'en' },
            ],
        })
        // The role reviewer is the least privileged site role that opens jContent.
        createServerAdministrator(admin, { siteKey, siteRole: 'reviewer' })
    })

    after(() => {
        deleteServerAdministrator(admin)
        deleteSite(siteKey)
        removeFixtureModules()
    })

    beforeEach(() => {
        cy.login(admin.username, admin.password)
    })

    it('renders the components of the module on its page in the Page Builder once enabled', () => {
        context.tag('server-administration', 'site-management', 'edit-mode')
        ManageModulesPage.visit().openDetails(module.id).enableOnSite(siteKey)

        JContentPage.visit(siteKey, `home/${modulePage.name}`)
            .frameBody()
            .find('.sitepagemodule-greeting')
            .should('have.text', modulePage.greeting)
    })

    it('removes the pages of the module from the pages tree once disabled with its contents', () => {
        context.tag('server-administration', 'site-management', 'jcontent-pages')
        ManageModulesPage.visit().openDetails(module.id).disableOnSiteAndPurge(siteKey)

        const pages = JContentPage.visit(siteKey, `home/${sitePageName}`)
        // The tree lists the children of home, so the absence below is not an unexpanded tree.
        pages.pagesTreeItem(sitePageName).should('be.visible')
        pages.pagesTreeItem(modulePage.name).should('not.exist')
    })
})
