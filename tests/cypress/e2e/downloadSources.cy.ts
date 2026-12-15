import { context } from '@jahia/cypress'
import { ManageModulesPage, manageModulesFrame } from '../page-object/ManageModulesPage'
import { fixtureJar, removeFixtureModules } from '../support/fixtureModules'
import { createServerAdministrator, deleteServerAdministrator, newTestUser } from '../support/serverAdministrator'

describe('Download of the sources of a module from its details', () => {
    context.tag('server-administration', 'developer')

    const admin = newTestUser()
    const module = { id: 'sitepagemodule', jar: 'sitepagemodule-1.0.0.jar' }
    // A git repository of the sources of the module, which the Jahia server clones.
    const sourcesUri = Cypress.env('MODULE_SOURCES_SCM_URI')

    before(() => {
        removeFixtureModules()
        cy.installAndStartModule(fixtureJar(module.jar).replace('cypress/fixtures/', ''))
        createServerAdministrator(admin)
    })

    after(() => {
        deleteServerAdministrator(admin)
        removeFixtureModules()
    })

    // TODO(qa-migration): the Jahia images of the CI install no git client, so the server cannot
    // check out any repository, and the CI serves no repository that it could clone. Jahia/selenium#1710.
    it.skip('closes the download form with no error, and offers to open the sources in the Studio', () => {
        cy.login(admin.username, admin.password)
        ManageModulesPage.visit().openDetails(module.id)
        manageModulesFrame().contains('button', 'Download sources').click()

        manageModulesFrame().find('#scmUriText').clear().type(sourcesUri, { parseSpecialCharSequences: false })
        manageModulesFrame().find('button[name="_eventId_downloadSources"]').click()

        manageModulesFrame().contains('button', 'Go to Studio').should('be.visible')
        // On a failed checkout, the flow shows the form again with the error.
        manageModulesFrame().find('.alert-danger').should('not.exist')
    })
})
