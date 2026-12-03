import { removeFixtureModules } from '../support/fixtureModules'

/**
 * Upload of modules through the REST API (POST /modules/api/bundles). A JavaScript module package (.tgz) goes
 * through the url transformer of javascript-modules-engine, and a jar does not (Jahia/module-manager#220).
 * Each test starts from a Jahia without the fixture modules, with the engine started.
 */
describe('Upload of modules through the REST API', () => {
    const TGZ = 'org.jahia.modules.javascript/tgz-upload-test'
    const JAR = 'org.jahia.modules/dummy1'
    const ENGINE = 'org.jahia.modules/javascript-modules-engine'
    const API = '/modules/api/bundles'

    type UploadResult = {
        status: number
        body: { bundleInfos?: { key: string }[]; message?: string; cause?: string; parseError?: boolean }
    }

    const auth = () => ({ user: 'root', pass: Cypress.env('SUPER_USER_PASSWORD'), sendImmediately: true })

    /**
     * A multipart body comes back as an ArrayBuffer, so the response is decoded before it is read. A refusal of the
     * security filter is plain text, which becomes the message.
     */
    const upload = (fileNames: string[], { authenticated = true } = {}): Cypress.Chainable<UploadResult> => {
        const formData = new FormData()
        formData.append('start', 'true')
        fileNames.forEach((fileName) =>
            cy
                .fixture(`assets/moduleManagement/${fileName}`, 'binary')
                .then((fixture) => formData.append('bundle', Cypress.Blob.binaryStringToBlob(fixture), fileName)),
        )
        return cy
            .then(() =>
                cy.request({
                    method: 'POST',
                    url: API,
                    ...(authenticated ? { auth: auth() } : {}),
                    body: formData,
                    failOnStatusCode: false,
                }),
            )
            .then((res) => {
                const text = new TextDecoder().decode(res.body)
                try {
                    return { status: res.status, body: JSON.parse(text) }
                } catch (e) {
                    // Only the security filter's refusal is plain text; any other non-JSON body is a failure to name.
                    return { status: res.status, body: { message: text, parseError: true } }
                }
            })
    }

    /** The module state of every installed version of a bucket, by version. */
    const states = (bucket: string): Cypress.Chainable<Record<string, string>> =>
        cy.request({ url: `${API}/${bucket}/*/_localInfo`, auth: auth() }).then((res) => {
            const infos = res.body as Record<string, { moduleState: string }>
            const byVersion: Record<string, string> = {}
            Object.keys(infos).forEach((key) => (byVersion[key.split('/').pop()] = infos[key].moduleState))
            return byVersion
        })

    /**
     * Polls the states until they match: the REST call returns once the bundle is started or stopped, but a Spring
     * module then goes through SPRING_STARTING before its module state reads STARTED. `partial` compares only the
     * versions that `expected` names, because a start refreshes the other versions of the module to INSTALLED.
     */
    const expectStates = (bucket: string, expected: Record<string, string>, { partial = false } = {}, attempts = 20) =>
        states(bucket).then((all) => {
            const actual = partial ? Cypress._.pick(all, Object.keys(expected)) : all
            if (attempts <= 1 || Cypress._.isEqual(actual, expected)) {
                expect(actual).to.deep.eq(expected)
            } else {
                // The interval of the poll, not a guess at how long the start takes (repeatUntil only polls the DOM).
                // eslint-disable-next-line cypress/no-unnecessary-waiting
                cy.wait(500)
                expectStates(bucket, expected, { partial }, attempts - 1)
            }
        })

    const operate = (key: string, operation: '_start' | '_stop') =>
        cy.request({ method: 'POST', url: `${API}/${key}/${operation}`, auth: auth(), form: true, body: {} })

    const keys = (result: UploadResult) => {
        expect(result.body.parseError, `a JSON body, got: ${result.body.message}`).to.be.undefined
        return result.body.bundleInfos.map((info) => info.key)
    }

    const RUNNING = ['STARTED', 'STARTING', 'SPRING_STARTING']

    /** The image can ship an engine beside the manifest's, and Jahia runs one version of a module at a time. */
    let engineVersion: string

    const resetState = () => {
        removeFixtureModules()
        states(ENGINE).then((engine) => {
            // A rerun after an aborted stopped-engine test finds no version running, and the stopped one RESOLVED.
            engineVersion ??=
                Cypress._.findKey(engine, (state) => Cypress._.includes(RUNNING, state)) ??
                Cypress._.findKey(engine, (state) => state === 'RESOLVED')
            expect(engineVersion, 'a running or RESOLVED version of javascript-modules-engine').to.exist
            if (!Cypress._.includes(RUNNING, engine[engineVersion])) {
                operate(`${ENGINE}/${engineVersion}`, '_start')
            }
            // The start answers before the module state reads STARTED, and a .tgz upload needs the engine running.
            expectStates(ENGINE, { [engineVersion]: 'STARTED' }, { partial: true })
        })
    }

    before(resetState)
    afterEach(resetState)

    it('installs and starts a JavaScript module package', () => {
        upload(['tgz-upload-test-1.0.0.tgz']).then((result) => {
            expect(result.status).to.eq(200)
            expect(keys(result)).to.deep.eq([`${TGZ}/1.0.0`])
        })
        expectStates(TGZ, { '1.0.0': 'STARTED' })
    })

    it('upgrades a JavaScript module package', () => {
        upload(['tgz-upload-test-1.0.0.tgz']).its('status').should('eq', 200)
        expectStates(TGZ, { '1.0.0': 'STARTED' })

        upload(['tgz-upload-test-1.1.0.tgz']).then((result) => {
            expect(result.status).to.eq(200)
            expect(keys(result)).to.deep.eq([`${TGZ}/1.1.0`])
        })
        expectStates(TGZ, { '1.0.0': 'INSTALLED', '1.1.0': 'STARTED' })
    })

    it('updates a JavaScript module package uploaded again with the same version', () => {
        upload(['tgz-upload-test-1.1.0.tgz']).its('status').should('eq', 200)
        expectStates(TGZ, { '1.1.0': 'STARTED' })

        upload(['tgz-upload-test-1.1.0.tgz']).then((result) => {
            expect(result.status).to.eq(200)
            expect(keys(result)).to.deep.eq([`${TGZ}/1.1.0`])
        })
        expectStates(TGZ, { '1.1.0': 'STARTED' })
    })

    it('installs and starts a jar', () => {
        upload(['dummy1-1.0.0.jar']).then((result) => {
            expect(result.status).to.eq(200)
            expect(keys(result)).to.deep.eq([`${JAR}/1.0.0`])
        })
        expectStates(JAR, { '1.0.0': 'STARTED' })
    })

    it('installs a jar and a JavaScript module package uploaded in one request', () => {
        upload(['dummy1-1.0.0.jar', 'tgz-upload-test-1.1.0.tgz']).then((result) => {
            expect(result.status).to.eq(200)
            expect(keys(result)).to.have.members([`${JAR}/1.0.0`, `${TGZ}/1.1.0`])
        })
        expectStates(JAR, { '1.0.0': 'STARTED' })
        expectStates(TGZ, { '1.1.0': 'STARTED' })
    })

    it('rejects a .tgz that is not a gzip archive with its cause', () => {
        upload(['tgz-broken-1.0.0.tgz']).then((result) => {
            expect(result.status).to.eq(500)
            expect(result.body.cause).to.contain('Not in GZIP format')
        })
        expectStates(TGZ, {})
    })

    it('rejects a request without a bundle', () => {
        upload([]).then((result) => {
            expect(result.status).to.eq(400)
            expect(result.body.message).to.eq('At least one bundle file is required')
        })
    })

    it('refuses an upload without credentials', () => {
        upload(['tgz-upload-test-1.1.0.tgz'], { authenticated: false }).then((result) => {
            expect(result.status).to.eq(401)
            expect(result.body.parseError, 'the refusal is plain text').to.be.true
            // The URI the server echoes carries the context path of the Jahia under test.
            expect(result.body.message).to.match(/not allowed to access resource .*\/modules\/api\/bundles$/)
        })
        expectStates(TGZ, {})
    })

    it('rejects a JavaScript module package while javascript-modules-engine is stopped', () => {
        states(ENGINE).then((engine) => {
            operate(`${ENGINE}/${engineVersion}`, '_stop')
            expectStates(ENGINE, { ...engine, [engineVersion]: 'RESOLVED' })
        })

        upload(['tgz-upload-test-1.1.0.tgz']).then((result) => {
            expect(result.status).to.eq(400)
            expect(result.body.message).to.contain(
                'JavaScript module packages (.tgz) need the Javascript Modules Engine. Install and start it first.',
            )
        })
        expectStates(TGZ, {})
    })
})
