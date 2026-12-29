import { context } from '@jahia/cypress'
import { ManageModulesPage } from '../page-object/ManageModulesPage'
import { fixtureJar, removeFixtureModules } from '../support/fixtureModules'
import { createServerAdministrator, deleteServerAdministrator, newTestUser } from '../support/serverAdministrator'

describe('Details of a dependency opened from the details of a module', () => {
    context.tag('server-administration', 'site-management')

    const admin = newTestUser()
    // labelsdependentmodule depends on labelstestmodule. The values are those of their manifests.
    const dependent = { id: 'labelsdependentmodule', name: 'Notes & <Dependent> "beta" été' }
    const dependency = {
        id: 'labelstestmodule',
        name: 'Reports & <Labels> "beta" été',
        description: 'Shows <labels> & "notes" été',
    }

    before(() => {
        removeFixtureModules()
        // The dependency comes first, because a module starts only once its dependencies are there.
        for (const { id } of [dependency, dependent]) {
            cy.installAndStartModule(fixtureJar(`${id}-1.0.0.jar`).replace('cypress/fixtures/', ''))
        }
        createServerAdministrator(admin)
    })

    after(() => {
        deleteServerAdministrator(admin)
        removeFixtureModules()
    })

    it('shows the name and the description of the dependency', () => {
        cy.login(admin.username, admin.password)
        const details = ManageModulesPage.visit().openDetails(dependent.id)
        details.title().should('contain.text', dependent.name)

        const dependencyDetails = details.openLinkedModule(dependency.name)
        dependencyDetails.title().should('contain.text', dependency.name)
        dependencyDetails.infoValues().should(($values) => {
            expect(Cypress._.map($values, (value) => value.textContent.trim())).to.include.members([
                dependency.id,
                dependency.description,
            ])
        })
    })
})
