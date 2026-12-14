import { addNode, context, createSite, deleteSite, enableModule, jfaker } from '@jahia/cypress'
import { JContentPage } from '../page-object/JContentPage'
import { ManageModulesPage } from '../page-object/ManageModulesPage'
import { fixtureJar, removeFixtureModules, uniqueToken } from '../support/fixtureModules'
import { createServerAdministrator, deleteServerAdministrator, newTestUser } from '../support/serverAdministrator'

describe('Content of a module stopped from the module list', () => {
    context.tag('server-administration', 'edit-mode')

    const siteKey = `stoppedModule${uniqueToken()}`
    const admin = newTestUser()
    const module = { id: 'sitepagemodule', version: '1.0.0', jar: 'sitepagemodule-1.0.0.jar' }
    const pageName = jfaker.internet.domainWord({ safe: true })
    const greetingName = jfaker.internet.domainWord({ safe: true })
    // The assertions read the rendered text, so both values keep their faker form.
    const greetingText = jfaker.lorem.sentence({ safe: true })
    const siblingText = jfaker.lorem.sentence({ safe: true })

    before(() => {
        removeFixtureModules()
        deleteSite(siteKey)
        cy.installAndStartModule(fixtureJar(module.jar).replace('cypress/fixtures/', ''))
        createSite(siteKey, { templateSet: 'qa-templatesSet', serverName: 'localhost', locale: 'en' })
        enableModule(module.id, siteKey)
        // A page that holds a content of the module, and a content of the core after it.
        addNode({
            parentPathOrId: `/sites/${siteKey}/home`,
            name: pageName,
            primaryNodeType: 'jnt:page',
            properties: [
                { name: 'j:templateName', type: 'STRING', value: 'simple' },
                { name: 'jcr:title', type: 'STRING', value: pageName, language: 'en' },
            ],
            children: [
                {
                    name: 'pagecontent',
                    primaryNodeType: 'jnt:contentList',
                    children: [
                        {
                            name: greetingName,
                            primaryNodeType: 'qaspm:greeting',
                            properties: [{ name: 'text', value: greetingText }],
                        },
                        {
                            name: 'sibling',
                            primaryNodeType: 'jnt:text',
                            properties: [{ name: 'text', value: siblingText, language: 'en' }],
                        },
                    ],
                },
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

    it('shows an error in place of the content, and renders the rest of the page', () => {
        cy.login(admin.username, admin.password)
        // The started module renders its content, so the error below comes from the stop.
        JContentPage.visit(siteKey, `home/${pageName}`).frameBody().should('contain.text', greetingText)

        ManageModulesPage.visit().search(module.id).stopVersion(module.id, module.version)

        const page = JContentPage.visit(siteKey, `home/${pageName}`)
        page.frameBody().should('contain.text', `No rendering set for node: ${greetingName}`)
        page.frameBody().should('not.contain.text', greetingText)
        page.frameBody().should('contain.text', siblingText)
    })
})
